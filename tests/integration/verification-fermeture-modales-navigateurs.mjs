import assert from 'node:assert/strict'
import { test } from 'node:test'
import { histoire, password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrir, attendre } from './navigateur-local.mjs'

const boutonConnexion = "document.querySelector('.gestion-entree-actions button:not(:disabled)')"
const modales = "document.querySelectorAll('dialog[open]')"

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' ferme le premier dialogue par clic extérieur et restitue le focus', { timeout: 50000 }, async t => {
    const fixture = await histoire('ADMIN', { comptesExemple: true })
    let demandes = 0
    const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', fixtureAuth: {
      ...fixture, async handler(request) {
        if (new URL(request.url).pathname.endsWith('/sign-in/username')) {
          demandes++
          await new Promise(resolve => setTimeout(resolve, 750))
        }
        return fixture.handler(request)
      }
    } })
    t.after(() => hote.close())
    const { naviguer, evaluer, clic, touche, taille } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    await naviguer(origine + '/administration')
    await page('Boolean(' + boutonConnexion + ')', 'Bouton de connexion')
    await taille(1360, 900)
    await evaluer(boutonConnexion + '.focus();' + boutonConnexion + '.click()')
    await page("document.activeElement?.id === 'identifiant'", 'Focus initial sur identifiant')
    const interieur = JSON.parse(await evaluer(`JSON.stringify((() => {
      const r = document.querySelector('.logo-modale').getBoundingClientRect()
      return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]
    })())`))
    await clic(...interieur)
    assert.equal(await evaluer(modales + '.length'), 1)
    await clic(3, 3)
    await page(modales + '.length === 0', 'Clic extérieur ferme la connexion')
    await page('document.activeElement === ' + boutonConnexion, 'Le focus revient au bouton visible')
    await evaluer(boutonConnexion + '.click()')
    await page(modales + '.length === 1', 'Réouverture de la modale')
    await touche('Escape')
    await page(modales + '.length === 0 && document.activeElement === ' + boutonConnexion, 'Échap ferme et restitue le focus')
    await evaluer(boutonConnexion + '.click()')
    await page("document.activeElement?.id === 'identifiant'", 'Connexion prête')
    await evaluer(`(() => {
      for (const [id,valeur] of Object.entries(${JSON.stringify({ identifiant: 'test_compte', 'mot-de-passe': password })})) {
        const champ = document.getElementById(id)
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(champ, valeur)
        champ.dispatchEvent(new Event('input',{bubbles:true}))
      }
    })()`)
    await touche('Enter')
    await touche('Enter')
    await page("Boolean(document.querySelector('.gestion-titre h1'))", 'Connexion terminée')
    assert.equal(demandes, 1)

  })

  test(moteur + ' protège la saisie et annule une confirmation imbriquée par clic extérieur', { timeout: 55000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3' })
    t.after(() => hote.close())
    const { naviguer, evaluer, clic, touche } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    await naviguer(origine + '/administration')
    await page('Boolean(' + boutonConnexion + ')', 'Entrée administration')
    const corps = JSON.stringify({ username: 'test_compte', password })
    assert.equal(await evaluer("fetch('/api/auth/sign-in/username',{method:'POST',headers:{'content-type':'application/json'},body:" + JSON.stringify(corps) + '}).then(r=>r.status)', true), 200)
    await naviguer(origine + '/administration')
    const compte = "document.querySelector('#bouton-gestion-compte')"
    await page('Boolean(' + compte + ')', 'Administration')
    await evaluer(compte + '.click()')
    await evaluer("[...document.querySelectorAll('.gestion-panneau button')].find(b=>b.textContent==='Modifier mon mot de passe').click()")
    await page("Boolean(document.getElementById('passe-nouveau'))", 'Formulaire de modification')
    await evaluer(`(() => {
      const champ = document.getElementById('passe-nouveau')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(champ, 'synthetique')
      champ.dispatchEvent(new Event('input',{bubbles:true}))
      champ.focus()
    })()`)
    await clic(3, 3)
    await page(modales + '.length === 2', 'Confirmation commune affichée')
    await clic(3, 3)
    await page(modales + ".length === 1 && document.getElementById('passe-nouveau').value === 'synthetique'", 'Seule la confirmation est fermée, la saisie subsiste')
    await touche('Escape')
    await page(modales + '.length === 2', 'Échap respecte la saisie')
    await evaluer("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Abandonner les modifications').click()")
    await page(modales + ".length === 0 && document.activeElement === " + compte, 'Abandon explicite et restitution du focus')
    await evaluer(compte + '.click()')
    await evaluer("[...document.querySelectorAll('.gestion-panneau button')].find(b=>b.textContent==='Modifier mon mot de passe').click()")
    await page("Boolean(document.getElementById('passe-nouveau'))", 'Modale réouverte')
    const nouveau = password + '9'
    await evaluer(`(() => {
      for (const [id,valeur] of Object.entries(${JSON.stringify({ 'passe-actuel': password, 'passe-nouveau': nouveau, 'passe-confirmation': nouveau })})) {
        document.getElementById(id).value = valeur
      }
      document.getElementById('passe-confirmation').focus()
    })()`)
    await touche('Enter')
    await page("location.pathname === '/'", 'Changement de mot de passe soumis par Entrée')
  })
}
