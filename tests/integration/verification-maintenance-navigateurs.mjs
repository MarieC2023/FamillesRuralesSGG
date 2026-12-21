import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { monterDocuments } from '../../server/documents/montage.js'

const enc = JSON.stringify
const racine = '/api/admin/documents/maintenance'
for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' affiche la Maintenance Admin+ et ses modales sans débordement', { timeout: 85000 }, async t => {
    const controles = []
    let preuveAncienne = false
    let parametres = { revision: 0, destinataires: [], budgetOctets: null, seuils: { vigilance: 70, attention: 85, critique: 95 } }
    const { hote, origine } = await lancerRecetteLocale({ role: 'SUPER_ADMIN', modeCatalogue: 'v3', monter(options) {
      const documents = monterDocuments(options)
      return async request => {
        const { pathname } = new URL(request.url)
        if (pathname === racine + '/verifier') {
          controles.push((await request.json()).cible)
          return documents(new Request(origine + racine, { headers: request.headers }))
        }
        if (pathname === '/api/admin/documents/stockage' || pathname === racine) {
          const reponse = await documents(request)
          if (!reponse.ok) return reponse
          const donnees = await reponse.json()
          const budget = { budgetOctets: 800_000_000, seuils: parametres.seuils }
          const mesure = 77_580_000
          if (pathname !== racine) return Response.json({ ...donnees, budget, octetsConnusUniques: mesure, globale: true })
          return Response.json({ ...donnees, stockage: { ...donnees.stockage, ...budget, octetsCatalogue: mesure } })
        }
        if (pathname === racine + '/nettoyage') return Response.json({ executable: false, nb: 0, octets: 0 })
        if (pathname === racine + '/parametres' && preuveAncienne) {
          return Response.json({ erreur: 'PREUVE_COMPTE_ANCIENNE' }, { status: 403 })
        }
        if (pathname === racine + '/parametres') {
          if (request.method === 'PUT') parametres = { ...await request.json(), revision: parametres.revision + 1 }
          return Response.json(parametres)
        }
        return documents(request)
      }
    } })
    t.after(() => hote.close())
    const { naviguer, evaluer, taille, capture, touche } = await ouvrir(t, moteur)
    const page = (expr, message) => attendre(evaluer, expr, message)
    const cliquer = (selecteur, libelle) =>
      evaluer('[...document.querySelectorAll(' + enc(selecteur) + ')].find(b=>b.textContent.trim()===' + enc(libelle) + ').click()')
    await naviguer(origine)
    await page('Boolean(document.querySelector("main"))', 'Accueil local')
    const appeler = async (route, corps) => JSON.parse(await evaluer(
      "fetch('/api/auth/" + route + "',{method:'POST', headers:{'content-type':'application/json'},body:" + enc(enc(corps)) +
      "}).then(async r=>JSON.stringify({statut:r.status, resultat:await r.json()}))", true))
    assert.equal((await appeler('sign-in/username', { username: 'test_compte', password })).resultat.etape, 'enrollement')
    const { totpURI } = (await appeler('two-factor/enable', { password })).resultat
    assert.equal((await appeler('two-factor/verify-totp', { code: codeFictif(totpURI) })).statut, 200)
    await naviguer(origine + '/administration')
    const nav = 'nav[aria-label=Administration] button'
    await page('[...document.querySelectorAll(' + enc(nav) + ')].some(b=>b.textContent.trim()==="Maintenance")', 'Entrée Admin+')
    const barres = async selecteur => JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll(${enc(selecteur)})].map(barre =>
      barre.value === 77580000 && barre.max === 800000000 && parseFloat(getComputedStyle(barre).height) >= 18 &&
      getComputedStyle(barre).accentColor === 'rgb(52, 118, 77)' && barre.parentElement.textContent.includes('9,7')))`))
    await page('document.querySelectorAll(".gestion-indicateur-stockage progress").length === 2', 'Barres de la navigation et du tableau de bord')
    assert.deepEqual(await barres('.gestion-indicateur-stockage progress'), [true, true])
    await cliquer(nav, 'Maintenance')
    await page('Boolean(document.querySelector(".gestion-maintenance-export button:enabled"))', 'Rapport disponible')
    assert.equal(await evaluer('document.querySelectorAll(".gestion-maintenance-grille > section").length'), 4)
    const cloche = '#bouton-gestion-notifications'
    await evaluer('document.querySelector(' + enc(cloche) + ').click()')
    await page('Boolean(document.querySelector(".gestion-panneau-notifications"))', 'Panneau ouvert')
    await evaluer('document.querySelector(".gestion-maintenance").dispatchEvent(new PointerEvent("pointerdown", { bubbles:true }))')
    await page('!document.querySelector(".gestion-panneau-notifications")', 'Fermeture au clic extérieur')
    await evaluer('document.querySelector(' + enc(cloche) + ').click()')
    await evaluer('document.querySelector(".gestion-panneau-notifications button[aria-label]").focus()')
    await touche('Escape')
    await page('!document.querySelector(".gestion-panneau-notifications")', 'Fermeture avec Échap')
    await evaluer('document.querySelector(".gestion-actions-techniques details summary").click()')
    assert(await evaluer('document.querySelector(".gestion-maintenance-prompt").getClientRects().length === 0'))
    await evaluer('document.querySelector(".gestion-actions-techniques details details summary").click()')
    assert(await evaluer('document.querySelector(".gestion-maintenance-prompt").getClientRects().length > 0'))
    assert.equal(await evaluer('document.querySelectorAll(".gestion-maintenance-services > article").length'), 5)
    assert(await evaluer('document.querySelector(".gestion-maintenance-services").textContent.includes("PostgreSQL local")'))
    assert.deepEqual(await barres('.gestion-maintenance .gestion-indicateur-stockage progress'), [true])
    assert.deepEqual(JSON.parse(await evaluer(`JSON.stringify(['vigilance','alerte','critique'].map(seuil => {
      const indicateur = document.querySelector('.gestion-maintenance .gestion-indicateur-stockage')
      const ancien = indicateur.dataset.seuil
      indicateur.dataset.seuil = seuil
      const couleur = getComputedStyle(indicateur.querySelector('progress')).accentColor
      indicateur.dataset.seuil = ancien
      return couleur
    }))`)), ['rgb(171, 84, 0)', 'rgb(184, 32, 40)', 'rgb(119, 19, 34)'])
    assert.equal(await evaluer('document.querySelector(".gestion-maintenance").textContent.includes("Journal technique récent")'), false)
    for (const [largeur, hauteur] of [[1440, 1000], [768, 1024], [390, 844], [320, 640]]) {
      await taille(largeur, hauteur)
      assert(await evaluer('document.querySelector(".gestion-maintenance-grille").getBoundingClientRect().right <= innerWidth'))
      if (largeur === 1440) {
        const mesures = JSON.parse(await evaluer('JSON.stringify([...document.querySelectorAll(".gestion-maintenance-grille>section")].map(e=>[e.offsetLeft,e.offsetHeight]))'))
        assert.equal(new Set(mesures.map(([gauche]) => gauche)).size, 2)
        assert.equal(new Set(mesures.map(([, hauteurCarte]) => hauteurCarte)).size, 1)
      }
      if ([1440, 390].includes(largeur)) await capture('maintenance-' + largeur)
    }
    await taille(1440, 1710)
    await capture('maintenance-page-complete')
    await taille(1440, 900)
    await cliquer('.gestion-maintenance button', 'Vérifier les services')
    await page('document.querySelector(".gestion-maintenance").textContent.includes("Rapport actualisé")', 'Contrôle des services affiché')
    assert.deepEqual(controles, ['services'])
    await evaluer('const bouton=[...document.querySelectorAll(".gestion-maintenance button")].find(b=>b.textContent.trim()==="Configurer les alertes"); bouton.focus(); bouton.click()')
    await page('Boolean(document.querySelector("dialog[open] h2"))', 'Modale alertes')
    await cliquer('dialog[open] button', 'Charger les paramètres')
    await page('Boolean(document.querySelector("dialog[open] legend"))', 'Paramètres chargés')
    await cliquer('dialog[open] button', 'Ajouter un destinataire')
    assert.equal(await evaluer('document.querySelectorAll("dialog[open] input[type=email]").length'), 1)
    await capture('maintenance-alertes-1440')
    await taille(390, 844)
    await capture('maintenance-alertes-390')
    await evaluer('const panneau = document.querySelector("dialog[open]"); panneau.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true,isPrimary:true,button:0,clientX:0,clientY:0})); panneau.dispatchEvent(new MouseEvent("click", {bubbles:true,button:0,clientX:0,clientY:0}))')
    await page('document.querySelectorAll("dialog[open]").length === 2', 'Confirmation commune des saisies non enregistrées')
    await cliquer('dialog[open] button', 'Reprendre la saisie')
    await page('document.querySelectorAll("dialog[open]").length === 1', 'Reprise de la saisie')
    await cliquer('dialog[open] button', 'Supprimer le destinataire')
    await touche('Escape')
    await page('!document.querySelector("dialog[open]")', 'Fermeture de la modale avec Échap')
    assert.equal(await evaluer('document.activeElement.textContent.trim()'), 'Configurer les alertes')
    await cliquer('.gestion-maintenance button', 'Gérer le stockage')
    await page('Boolean(document.querySelector("dialog[open] h2"))', 'Modale stockage')
    await cliquer('dialog[open] button', 'Charger les paramètres')
    await page('Boolean(document.querySelector("dialog[open] select"))', 'Unités du budget')
    await evaluer(`(() => {
      const unite = document.querySelector('dialog[open] select'); unite.value = 'Go';
      unite.dispatchEvent(new Event('change', {bubbles:true}));
      const budget = document.querySelector('dialog[open] input[type=number]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(budget,'1.25');
      budget.dispatchEvent(new Event('input',{bubbles:true}));
    })()`)
    await cliquer('dialog[open] button', 'Enregistrer')
    await page('document.querySelector("dialog[open] [role=status]")?.textContent.includes("enregistrés")', 'Budget enregistré')
    assert.equal(parametres.budgetOctets, 1_250_000_000)
    await touche('Escape')
    await page('!document.querySelector("dialog[open]")', 'Modale stockage fermée')
    preuveAncienne = true
    await cliquer('.gestion-maintenance button', 'Configurer les alertes')
    await page('Boolean(document.querySelector("dialog[open] h2"))', 'Modale alertes rouverte')
    await cliquer('dialog[open] button', 'Charger les paramètres')
    await page('Boolean(document.querySelector("dialog[open] input[autocomplete=one-time-code]"))', 'Réauthentification Admin+')
    await touche('Escape')
    await page('!document.querySelector("dialog[open]")', 'Fermeture de la modale avec confirmation')
    await cliquer('.gestion-maintenance button', 'Examiner le nettoyage')
    await page('document.querySelector("dialog[open]")?.textContent.includes("nettoyage manuel reste désactivé")', 'Inventaire sans purge')
    await capture('maintenance-inventaire-390')
  })
}
test('Chrome vérifie que la carte Camps vide garde une hauteur compacte', { timeout: 45_000 }, async t => {
  const { hote, origine } = await lancerRecetteLocale({ role: 'ADMIN', modeCatalogue: 'v3', cataloguePublic: true })
  t.after(() => hote.close())
  const { naviguer, evaluer, taille, capture } = await ouvrir(t, 'chrome')
  await naviguer(origine)
  await attendre(evaluer, 'Boolean(document.querySelector("main"))', 'Site de recette')
  const corps = enc({ username: 'test_compte', password })
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{
    method:'POST', headers:{ 'Content-Type':'application/json' }, body: ${enc(corps)}
  }).then(reponse => reponse.status)`, true), 200)
  await naviguer(origine + '/administration')
  const entree = '[...document.querySelectorAll("nav[aria-label=Administration] button")].find(b => b.textContent.trim() === "Centre de loisirs")'
  await attendre(evaluer, 'Boolean(' + entree + ')', 'Entrée Centre de loisirs')
  await evaluer('(' + entree + ').click()')
  const camping = 'document.querySelector(\'.gestion-espace-document[aria-label="Camps"]\')'
  await attendre(evaluer, camping + '?.textContent.includes("Aucun contenu en ligne")', 'État vide des Camps')
  for (const largeur of [320, 390, 768, 1024, 1440]) {
    await taille(largeur, 850)
    const mesure = await evaluer(`(() => {
      const carte = ${camping};
      return { alignement:getComputedStyle(carte).alignSelf, bord:carte.getBoundingClientRect().right,
        fenetre:document.documentElement.clientWidth, vide:carte.dataset.vide,
        blocVisuel:carte.querySelector('.gestion-espace-visuel').getBoundingClientRect().height };
    })()`)
    assert.equal(mesure.alignement, 'start', JSON.stringify(mesure))
    assert.equal(mesure.blocVisuel, 0, JSON.stringify(mesure))
    assert(mesure.bord <= mesure.fenetre + 1, JSON.stringify(mesure))
    if (largeur === 390 || largeur === 1440) {
      await evaluer(camping + '.scrollIntoView({block:"center", behavior:"instant"})')
      await attendre(evaluer, camping + '.getBoundingClientRect().top < innerHeight - 80', 'Carte Camps visible dans la capture')
      await capture('carte-camps-vide-' + largeur)
    }
  }
})
