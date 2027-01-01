import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const api = '/api/admin/documents'
const menus = 'section[aria-label="Menu de la semaine"]'
const modale = '.gestion-modale[open]'
const connexion = JSON.stringify({ username: 'test_compte', password })

function connecter(origine) {
  return fetch(origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json' }, body: connexion
  })
}

async function peupler(t) {
  const contenu = await readFile(new URL('../../src/assets/menu/menu.webp', import.meta.url))
  const debut = Date.parse('2026-12-10T12:50:00Z')
  let instant = debut
  const horloge = () => new Date(instant).toISOString()
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    modeCatalogue: 'v3', pdfHistoriques: true, horloge, titresMetier: true, cataloguePublic: true,
    validateurFichier: () => ({ octets: contenu, mediaType: 'image/webp' })
  })
  t.after(() => hote.close())
  const session = await connecter(origine)
  assert.equal(session.status, 200)
  const cookie = session.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
  const appeler = (chemin, method, objet, enTetes = {}) => fetch(origine + chemin, {
    method, headers: { origin: origine, cookie, 'idempotency-key': randomUUID(),
      ...(Buffer.isBuffer(objet) ? {} : { 'content-type': 'application/json' }), ...enTetes },
    body: Buffer.isBuffer(objet) ? objet : JSON.stringify(objet)
  })
  async function joindre(documentId, version, nom) {
    const rep = await appeler(api + '/' + documentId + '/fichier', 'POST', contenu, { 'x-document-version': String(version),
      'x-document-file-id': randomUUID(), 'x-document-nom-original': encodeURIComponent(nom) })
    assert.equal(rep.status, 200, await rep.clone().text())
    return (await rep.json()).version
  }
  async function ajouter(title, category = 'restauration.menus') {
    const documentId = randomUUID()
    const rep = await appeler(api, 'POST', { documentId, category, slot: null, title })
    assert.equal(rep.status, 201)
    return { documentId, version: await joindre(documentId, 1, title + '.webp') }
  }
  async function publier(document, options = {}) {
    const rep = await appeler(api + '/actions', 'POST', { ...document, action: 'publier', ...options })
    assert.equal(rep.status, 200, await rep.clone().text())
    return { ...document, version: (await rep.json()).version }
  }
  async function titre(document, title) {
    const rep = await appeler(api + '/' + document.documentId, 'PATCH', { version: document.version, title })
    assert.equal(rep.status, 200)
    return { ...document, version: (await rep.json()).version }
  }
  let courant = await publier(await ajouter('Menu en ligne A'))
  for (let n = 1; n <= 11; n++) {
    instant += 1000
    courant = await publier(await titre(courant, n === 11 ? 'Menu en ligne final' : 'Menu historique ' + n))
  }
  courant = await titre(courant, 'Menu à publier en premier')
  courant.version = await joindre(courant.documentId, courant.version, 'Menu futur.webp')
  const programme = await publier(courant, { startAt: '2026-12-10T14:00:00Z' })
  const suivant = await publier(await ajouter('Menu à publier ensuite'), { startAt: '2026-12-10T15:00:00Z' })
  const expire = await publier(await ajouter('Menu expiré'), { endAt: '2026-12-10T12:55:00Z' })
  await ajouter('Brouillon de menu A')
  await ajouter('Brouillon de menu B')
  await publier(await ajouter('Fermeture de qualification', 'restauration.fermetures'))
  instant = Date.parse('2026-12-10T13:00:00Z')
  return { origine, programme, suivant, expire, releverCatalogue,
    ajouterFermeturePubliee: async title => publier(await ajouter(title, 'restauration.fermetures')) }
}

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' simplifie les actions et retrouve la publication précédente', { timeout: 145000 }, async t => {
    const { origine, programme, suivant, expire, releverCatalogue, ajouterFermeturePubliee } = await peupler(t)
    const navigateur = await ouvrir(t, moteur)
    const { evaluer, naviguer, taille, touche, capture } = navigateur
    const attendreDom = (condition, message) => attendre(evaluer, condition, message, 17000)
    const texte = sel => evaluer('document.querySelector(' + JSON.stringify(sel) + ')?.innerText ?? ""')
    const cliquer = (sel, libelle) => evaluer(`[...document.querySelectorAll(${JSON.stringify(sel)})]
      .find(bouton => bouton.textContent.trim() === ${JSON.stringify(libelle)}).click()`)
    const attendreBouton = (sel, libelle) => attendreDom(`[...document.querySelectorAll(${JSON.stringify(sel)})]
      .some(bouton => bouton.textContent.trim() === ${JSON.stringify(libelle)})`, libelle)
    const pied = modale + ' .gestion-actions-document'
    const boutonPied = pied + ' button'
    const ferme = modale + ' .gestion-fermer'
    const aucunDialogue = '!document.querySelector(".gestion-modale[open]")'
    const confirmation = 'dialog.gestion-confirmation[open]'
    const boutonConfirmation = confirmation + ' button'
    await naviguer(origine)
    await attendreDom('Boolean(document.querySelector("main"))', 'Accueil local')
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', {
      method: 'POST', headers: {'content-type':'application/json'}, body: ${JSON.stringify(connexion)}
    }).then(rep => rep.status)`, true), 200)
    await naviguer(origine + '/administration')
    await attendreBouton('#gestion-lateral nav button', 'Restauration scolaire')
    await cliquer('#gestion-lateral nav button', 'Restauration scolaire')
    await attendreBouton(menus + ' button', 'Voir les prochaines publications (2)')
    const texteMenus = await texte(menus)
    assert(texteMenus.includes('Menu en ligne final') && texteMenus.includes('Menu à publier en premier'))
    assert(!texteMenus.includes('Consulter l’historique'))
    assert(!texteMenus.includes('Menu à publier ensuite') && !texteMenus.includes('Menu expiré') && !texteMenus.includes('Menu historique 1'))
    assert(texteMenus.includes('Consulter les brouillons (2)') && texteMenus.includes('Voir les prochaines publications (2)'))
    assert.equal(await evaluer('document.querySelectorAll(".gestion-espace-document").length'), 3)
    const fermetures = 'section[aria-label="Fermetures de la restauration"]'
    assert.equal((await texte(fermetures)).split('Fermetures de la restauration').length - 1, 1)
    assert((await texte(fermetures)).includes('Aucune publication programmée'))
    for (const [largeur, hauteur] of [[1440, 900], [768, 1024], [864, 390], [390, 844]]) {
      await taille(largeur, hauteur)
      await attendreDom(`innerWidth === ${largeur} && innerHeight === ${hauteur}`, 'Format écran')
      assert(await evaluer('document.documentElement.scrollWidth <= innerWidth'))
      if (largeur === 1440) {
        const [crayons, lignes] = JSON.parse(await evaluer(`JSON.stringify([
          [...document.querySelectorAll('.gestion-espace-entete .gestion-crayon')].map(e=>e.getBoundingClientRect().top),
          [...document.querySelectorAll('.gestion-cartes-documentaires .gestion-espace-document')]
            .map(carte=>carte.querySelector('.gestion-ligne').getBoundingClientRect().top)
        ])`))
        assert.equal(crayons.length, 3)
        assert(Math.max(...crayons) - Math.min(...crayons) < 2, 'Positions des crayons : ' + crayons)
        assert(Math.max(...lignes) - Math.min(...lignes) < 2, 'Positions des informations sous les visuels : ' + lignes)
      }
      await capture('cartes-documentaires-' + largeur)
    }
    await taille(1440, 900)
    await cliquer(menus + ' button', 'Voir les prochaines publications (2)')
    await attendreDom('document.querySelectorAll(".gestion-modale[open] .gestion-ligne").length === 2', 'Deux programmations')
    await evaluer('document.querySelector(".gestion-modale[open] .gestion-ligne").click()')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur programmé')
    assert((await texte(modale)).includes('Modifier la publication programmée'))
    for (const libelle of ['Fichier actuellement publié', 'Menu en ligne A.webp', 'Prochain fichier', 'Menu futur.webp', 'Période de publication']) {
      assert((await texte(modale)).includes(libelle), libelle)
    }
    assert(await evaluer('document.querySelector("button[value=programmer]").disabled'))
    const sommaire = pied + ' summary'
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').focus()')
    await touche('Enter')
    await attendreDom('Boolean(document.activeElement.closest(".gestion-actions-document-menu[open]") && document.activeElement.matches("button"))',
      'Menu ouvert au clavier et première action focalisée')
    const premiereCommande = await evaluer('document.activeElement.textContent')
    await touche('ArrowDown')
    await attendreDom(`Boolean(document.activeElement.closest('.gestion-actions-document-menu[open]')) &&
      document.activeElement.textContent !== ${JSON.stringify(premiereCommande)}`, 'La flèche atteint une autre commande du menu')
    await touche('Escape')
    await attendreDom(`!document.querySelector('.gestion-actions-document-menu[open]') &&
      document.activeElement.matches(${JSON.stringify(sommaire)}) && Boolean(document.querySelector('#document-titre'))`, 'Menu fermé, focus rendu')
    await capture('editeur-programme')
    await evaluer(`(() => {
      const input = document.querySelector('#document-titre')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Menu programmé corrigé')
      input.dispatchEvent(new Event('input',{bubbles:true}))
    })()`)
    await capture('editeur-programme-modifie')
    await cliquer(boutonPied, 'Enregistrer les modifications')
    await attendreDom('document.querySelector(".atelier-documents [role=status]")?.textContent === "Modifications enregistrées."', 'Programmation modifiée')
    assert.equal(releverCatalogue().documents[programme.documentId].next.title, 'Menu programmé corrigé')
    assert.equal(releverCatalogue().documents[programme.documentId].current.title, 'Menu en ligne final')
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').click()')
    await cliquer(boutonPied, 'Annuler la programmation')
    await attendreBouton(boutonConfirmation, 'Confirmer')
    assert((await texte(confirmation)).includes('Menu en ligne final'))
    await cliquer(boutonConfirmation, 'Annuler')
    assert(releverCatalogue().documents[programme.documentId].next)
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').click()')
    await cliquer(boutonPied, 'Annuler la programmation')
    await cliquer(boutonConfirmation, 'Confirmer')
    await attendreDom('document.querySelector(".atelier-documents [role=status]")?.textContent.startsWith("Programmation annulée.")', 'Annulation confirmée')
    assert.equal(releverCatalogue().documents[programme.documentId].next, null)
    assert.equal(releverCatalogue().documents[programme.documentId].current.title, 'Menu en ligne final')
    assert(releverCatalogue().documents[suivant.documentId].next)
    await evaluer('document.querySelector(' + JSON.stringify(ferme) + ').click()')
    await attendreDom(aucunDialogue, 'Retour aux cartes')
    await attendreDom(`!document.querySelector(${JSON.stringify(menus)}).innerText.includes('Voir les prochaines publications')`,
      'Le raccourci disparaît quand une seule programmation reste')
    await cliquer('#gestion-lateral nav button', 'Tableau de bord')
    await attendreDom('Boolean(document.querySelector(".gestion-compteurs [data-statut=expire]"))', 'Filtre des publications expirées')
    await evaluer('document.querySelector(".gestion-compteurs [data-statut=expire]").click()')
    const ligneExpiree = '[...document.querySelectorAll(".gestion-ligne")].find(b => b.querySelector("strong")?.textContent === "Menu expiré")'
    await attendreDom('Boolean(' + ligneExpiree + ')', 'Document expiré dans le tableau de bord')
    await evaluer(ligneExpiree + '.click()')
    await attendreDom('Boolean(document.querySelector("button[value=publier]:not(:disabled)"))', 'Action de republication')
    assert.equal(await texte('button[value=publier]'), 'Republier')
    await capture('editeur-expire')
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').click()')
    await cliquer(boutonPied, 'Placer le document en corbeille')
    await cliquer(boutonConfirmation, 'Confirmer')
    await attendreDom('document.querySelector(".atelier-documents [role=status]")?.textContent === "Action enregistrée."', 'Corbeille depuis le filtre Expirées')
    assert(releverCatalogue().documents[expire.documentId].trash)
    await evaluer('document.querySelector(' + JSON.stringify(ferme) + ').click()')
    await attendreDom(aucunDialogue, 'Retour aux cartes')
    await evaluer('document.querySelector(' + JSON.stringify(menus + ' .gestion-crayon') + ').click()')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Publication courante')
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').click()')
    assert(!(await texte(pied)).includes('corbeille'))
    await cliquer(boutonPied, 'Récupérer la version précédente')
    await cliquer(boutonConfirmation, 'Confirmer')
    await attendreDom('Boolean(document.querySelector(".atelier-documents-apercu img")?.naturalWidth)', 'Version précédente prévisualisée')
    assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'Menu historique 10')
    assert.equal(releverCatalogue().documents[programme.documentId].current.title, 'Menu en ligne final')
    await capture('version-precedente')
    await evaluer('document.querySelector(' + JSON.stringify(ferme) + ').click()')
    await attendreDom(aucunDialogue, 'Retour aux cartes')
    await attendreBouton(menus + ' button', 'Consulter les brouillons (3)')
    await cliquer(menus + ' button', 'Consulter les brouillons (3)')
    await evaluer(`[...document.querySelectorAll(".gestion-modale[open] .gestion-ligne")]
      .find(b => b.querySelector("strong")?.textContent === "Brouillon de menu A").click()`)
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur de brouillon')
    await capture('editeur-brouillon')
    await evaluer(`(() => {
      const input = document.querySelector('#document-titre')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Brouillon enregistré sans publier')
      input.dispatchEvent(new Event('input',{bubbles:true}))
    })()`)
    await evaluer('document.querySelector(' + JSON.stringify(sommaire) + ').click()')
    await cliquer(boutonPied, 'Enregistrer en brouillon')
    await attendreDom('document.querySelector(".atelier-documents [role=status]")?.textContent === "Brouillon enregistré."', 'Brouillon sauvegardé')
    const sauvegarde = Object.values(releverCatalogue().documents).find(doc => doc.draft?.title === 'Brouillon enregistré sans publier')
    assert(sauvegarde && !sauvegarde.current && !sauvegarde.next)
    await evaluer('document.querySelector(' + JSON.stringify(ferme) + ').click()')
    await attendreDom(aucunDialogue, 'Retour à la restauration')
    await evaluer('document.querySelector(' + JSON.stringify(menus + ' .gestion-crayon') + ').click()')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur de publication en ligne')
    assert.equal(await texte('button[value=publier]'), 'Publier les modifications')
    await capture('editeur-en-ligne')
    await evaluer('document.querySelector(' + JSON.stringify(ferme) + ').click()')
    await attendreDom(aucunDialogue, 'Retour aux cartes pour un nouveau document')
    await cliquer('.gestion-contenu button', 'Ajouter un document')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur de nouveau document')
    assert.equal(await texte('button[value=publier]'), 'Publier maintenant')
    await capture('editeur-nouveau')

    await ajouterFermeturePubliee('Seconde fermeture de qualification')
    await naviguer(origine + '/administration?qualification=ordre')
    await attendreDom('Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord après rechargement')
    await cliquer('#gestion-lateral nav button', 'Restauration scolaire')
    const boutonOrdre = fermetures + ' button[aria-label^="Modifier l"][aria-label$="ordre des documents"]'
    await attendreDom('document.body.innerText.includes("Seconde fermeture de qualification")', 'Deuxième fermeture chargée')
    assert(await evaluer('Boolean(document.querySelector(' + JSON.stringify(boutonOrdre) + '))'))
    await evaluer('document.querySelector(' + JSON.stringify(boutonOrdre) + ').click()')
    const fleches = modale + ' ol button'
    await attendreDom('document.querySelectorAll(' + JSON.stringify(fleches) + ').length === 4', 'Flèches de classement')
    const etats = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll(${JSON.stringify(fleches)})].map(button => {
      const svg = button.querySelector('svg');
      const style = getComputedStyle(button);
      const largeurAttendue = [style.paddingLeft, style.paddingRight, style.borderLeftWidth,
        style.borderRightWidth].reduce((total, valeur) => total + parseFloat(valeur), parseFloat(style.fontSize) / 2);
      return [button.disabled, button.textContent.trim(), svg?.getAttribute('aria-hidden'),
        svg?.getBoundingClientRect().width, svg?.getBoundingClientRect().height,
        getComputedStyle(svg.querySelector('path')).stroke === style.color,
        Math.abs(button.getBoundingClientRect().width - largeurAttendue) < 1];
    }))`))
    assert.deepEqual(etats, [true, false, false, true].map(disabled => [disabled, '', 'true', 14, 14, true, true]))
    await capture('cloture-restauration-fleches-svg')
  })
}
