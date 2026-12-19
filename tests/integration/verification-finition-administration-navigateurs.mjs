import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consignerProgrammationDocumentaire } from '../../server/documents/alertes.js'
import { id } from '../documents/fixtures.mjs'
import { password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const titre = 'Document synthétique retiré'
const reference = '/administration'

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' acquitte un document indisponible et conserve les toggles indépendants', { timeout: 100000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({
      modeCatalogue: 'v3',
      preparerCatalogue(catalogue) {
        catalogue.schemaVersion = 3
        consignerProgrammationDocumentaire(catalogue, {
          documentId: id(910), categorie: 'restauration.menus', operationId: id(911),
          maintenant: '2026-12-10T12:00:00Z', titre
        })
      },
    })
    t.after(() => hote.close())
    const { naviguer, evaluer, taille, touche, capture } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    async function connecter() {
      await page('Boolean(document.querySelector("main"))', 'Accueil local')
      const corps = JSON.stringify({ username: 'test_compte', password })
      assert.equal(await evaluer(
        "fetch('/api/auth/sign-in/username',{method:'POST',headers:{'content-type':'application/json'},body:" +
          JSON.stringify(corps) + '}).then(r=>r.status)', true), 200)
      await naviguer(origine + reference)
      await page('Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
    }

    await naviguer(origine)
    await connecter()
    const cloche = "document.getElementById('bouton-gestion-notifications')"
    await evaluer(cloche + '.click()')
    const notification = "[...document.querySelectorAll('.gestion-notification')].find(b=>b.textContent.includes(" + JSON.stringify(titre) + '))'
    await page('Boolean(' + notification + ')', 'Notification pour un document indisponible')
    for (const [largeur, hauteur] of [[1440, 900], [768, 1024], [390, 844]]) {
      await taille(largeur, hauteur)
      assert(await evaluer("document.querySelector('.gestion-panneau-notifications').getBoundingClientRect().right <= innerWidth"))
    }
    await evaluer(notification + '.click()')
    await page('!' + notification, 'La notification lue a disparu')
    assert(await evaluer("Boolean(document.querySelector('.gestion-compteurs'))"), 'Le tableau de bord reste ouvert')
    const toutLire = "[...document.querySelectorAll('.gestion-panneau-notifications button')].find(b=>b.textContent.trim()==='Tout marquer comme lu')"
    if (await evaluer('Boolean(' + toutLire + ')')) await evaluer(toutLire + '.click()')
    await page("document.querySelector('.gestion-panneau-notifications [role=status]')?.textContent.includes('Vous êtes à jour !')", 'État vide')
    assert(await evaluer('!' + cloche + '.querySelector("span")'))
    await capture('notifications-a-jour')

    const statut = await evaluer("fetch('/api/auth/sign-out',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).then(r=>r.status)", true)
    assert.equal(statut, 200)
    await naviguer(origine)
    await connecter()
    await evaluer(cloche + '.click()')
    await page("document.querySelector('.gestion-panneau-notifications [role=status]')?.textContent.includes('Vous êtes à jour !')", 'Lecture conservée après reconnexion')
    await evaluer("document.getElementById('bouton-gestion-compte').click()")
    await evaluer("[...document.querySelectorAll('.gestion-panneau button')].find(b=>b.textContent==='Modifier mon mot de passe').click()")
    await page("Boolean(document.getElementById('passe-nouveau'))", 'Formulaire de changement')
    assert(await evaluer("[...document.querySelectorAll('dialog[open] .champ-secret input')].every(champ=>champ.type==='password')"))
    const bouton = "document.querySelector('button[aria-controls=passe-nouveau]')"
    await evaluer(bouton + '.focus()')
    await touche('Space')
    await page("document.getElementById('passe-nouveau').type==='text' && " +
      "document.getElementById('passe-actuel').type==='password' && document.getElementById('passe-confirmation').type==='password' && " +
      'document.activeElement === ' + bouton, 'Affichage clavier indépendant et focus conservé')
    await touche('Space')
    await capture('mot-de-passe-masque')
    await touche('Escape')
    await page("document.activeElement?.id === 'bouton-gestion-compte'", 'Focus restitué')
  })
}

test('Chrome actualise les compteurs du tableau de bord au changement d’échéance', { timeout: 35000 }, async t => {
  let maintenant = '2026-12-10T12:00:00Z'
  const debut = '2026-12-10T13:00:00Z'
  const fin = '2026-12-11T13:00:00Z'
  const titre = 'Menu de contrôle'
  const { hote, origine } = await lancerRecetteLocale({
    modeCatalogue: 'v3', horloge: () => maintenant,
    preparerCatalogue(catalogue) {
      catalogue.schemaVersion = 3
      const document = Object.values(catalogue.documents).find(doc => doc.category === 'restauration.menus' && doc.current)
      assert(document)
      document.next = { ...document.current, title: titre, startAt: debut, endAt: fin }
      document.current = null
    },
  })
  t.after(() => hote.close())
  const { naviguer, evaluer } = await ouvrir(t, 'chrome')
  const page = (expression, message) => attendre(evaluer, expression, message)
  await naviguer(origine)
  await page('Boolean(document.querySelector("main"))', 'Accueil local')
  const corps = JSON.stringify({ username: 'test_compte', password })
  assert.equal(await evaluer(
    "fetch('/api/auth/sign-in/username',{method:'POST',headers:{'content-type':'application/json'},body:" +
      JSON.stringify(corps) + '}).then(r=>r.status)', true), 200)
  await naviguer(origine + reference)
  const compteur = etat => "Number(document.querySelector('.gestion-compteurs [data-statut=" + etat + "] strong')?.textContent)"
  await page(compteur('programme') + ' >= 1', 'Menu programmé compté')
  const programmes = await evaluer(compteur('programme'))
  const expires = await evaluer(compteur('expire'))
  maintenant = debut
  await evaluer("document.dispatchEvent(new Event('visibilitychange'))")
  await page(compteur('programme') + ' === ' + (programmes - 1), 'Sortie du compteur Programmées')
  await evaluer("document.querySelector('.gestion-compteurs [data-statut=publie]').click()")
  await page("document.querySelector('.gestion-dashboard').textContent.includes(" + JSON.stringify(titre) + ')', 'Menu en cours, regroupé dans la restauration')
  maintenant = fin
  await evaluer("document.dispatchEvent(new Event('visibilitychange'))")
  await page(compteur('expire') + ' > ' + expires, 'Le tableau recalcule les expirations')
  assert(await evaluer("!document.querySelector('.gestion-dashboard').textContent.includes(" + JSON.stringify(titre) + ')'))
  await evaluer("document.querySelector('.gestion-compteurs [data-statut=expire]').click()")
  await page("document.querySelector('.gestion-dashboard').textContent.includes(" + JSON.stringify(titre) + ')', 'Le menu figure dans les publications expirées')
})

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' distingue les actions de la corbeille et affiche la confirmation commune', { timeout: 60000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({
      modeCatalogue: 'v3',
      preparerCatalogue(catalogue) {
        catalogue.schemaVersion = 3
        const menu = Object.values(catalogue.documents).find(doc => doc.category === 'restauration.menus' && doc.current)
        assert(menu)
        menu.trash = { trashedAt: '2026-12-03T13:01:00Z' }
      },
    })
    t.after(() => hote.close())
    const { naviguer, evaluer, taille, capture, touche } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    await naviguer(origine)
    await page('Boolean(document.querySelector("main"))', 'Accueil local')
    const corps = JSON.stringify({ username: 'test_compte', password })
    assert.equal(await evaluer(
      "fetch('/api/auth/sign-in/username',{method:'POST',headers:{'content-type':'application/json'},body:" +
        JSON.stringify(corps) + '}).then(r=>r.status)', true), 200)
    await naviguer(origine + reference)
    const navigation = "[...document.querySelectorAll('#gestion-lateral nav button')].find(b=>b.textContent.trim()==='Corbeille')"
    await page('Boolean(' + navigation + ')', 'Navigation Corbeille')
    await evaluer(navigation + '.click()')
    const liste = "document.querySelector('.gestion-liste')"
    await page(liste + "?.textContent.includes('moins d’une journée')", 'Moins d’une journée')
    const actions = (texte) => "[...document.querySelectorAll('.gestion-liste button')].find(b=>b.textContent.trim()===" + JSON.stringify(texte) + ')'
    const restaurer = actions('Restaurer')
    const supprimer = actions('Supprimer définitivement')
    assert(await evaluer('getComputedStyle(' + restaurer + ').backgroundColor !== getComputedStyle(' + supprimer + ').backgroundColor'))
    assert(await evaluer(supprimer + '.classList.contains("bouton-action") && ' + restaurer + '.classList.contains("gestion-action-restaurer")'))
    await taille(390, 844)
    await evaluer(supprimer + '.focus(); ' + supprimer + '.click()')
    await page("Boolean(document.querySelector('dialog.gestion-confirmation[open]'))", 'Confirmation intégrée')
    await capture('corbeille-confirmation')
    await touche('Escape')
    await page("!document.querySelector('dialog.gestion-confirmation[open]')", 'Échap annule')
    assert(await evaluer('Boolean(' + restaurer + ')'))
  })
}
