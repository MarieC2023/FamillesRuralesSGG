import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { pdfVierge } from '../documents/fixtures-migration.mjs'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'
import { ajouterInscriptionHistorique } from './fixtures-inscriptions.mjs'
import { inscriptionsLoisirs, standardsLoisirs } from '../../shared/espaces-loisirs.js'

const portrait = await readFile(new URL('../../src/assets/planning/merc1.webp', import.meta.url))
const paysage = await readFile(new URL('../../src/assets/menu/0menu.webp', import.meta.url))
const connexion = JSON.stringify({ username: 'test_compte', password })
const grille = '.gestion-cartes-documentaires'
const carte = titre => grille + ' > section[aria-label="' + titre + '"]'
const loisirs = 'Centre de loisirs'
const restauration = 'Restauration scolaire'

async function peupler(t) {
  let instant = Date.parse('2026-12-10T13:00:00Z')
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    modeCatalogue: 'v3', pdfHistoriques: true, titresMetier: true, cataloguePublic: true,
    preparerCatalogue: (catalogue, objets) => ajouterInscriptionHistorique(catalogue, objets, {
      titre: 'Inscription dynamique de qualification', octets: paysage
    }),
    horloge: () => new Date(instant).toISOString(),
    validateurFichier: octets => ({ octets, mediaType:
      Buffer.from(octets).subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : 'image/webp' }),
    deposerPdfLocal: creerDepotPdfLocal((octets, mode) => ({
      type: mode === 'pdf' ? 'application/pdf' : 'image/webp',
      nombrePages: mode === 'pdf' ? 2 : null,
      sha256: createHash('sha256').update(octets).digest('hex'),
      derives: mode === 'pdf' ? [{ numero: 1, octets: portrait }, { numero: 2, octets: paysage }] : [{ numero: 1, octets }]
    }))
  })
  t.after(() => hote.close())
  const session = await fetch(origine + '/api/auth/sign-in/username', { method: 'POST',
    headers: { origin: origine, 'content-type': 'application/json' }, body: connexion })
  assert.equal(session.status, 200)
  const cookie = session.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
  const appeler = (chemin, objet, headers = {}) => fetch(origine + chemin, {
    method: objet === undefined ? 'GET' : 'POST',
    headers: { origin: origine, cookie, 'idempotency-key': randomUUID(),
      ...(Buffer.isBuffer(objet) ? {} : { 'content-type': 'application/json' }), ...headers },
    body: Buffer.isBuffer(objet) || objet === undefined ? objet : JSON.stringify(objet)
  })
  const api = '/api/admin/documents'
  async function ajouter(category, title, octets, rubrique, etat = 'publie') {
    instant += 1000
    const documentId = randomUUID()
    assert.equal((await appeler(api, { category, title, rubrique, documentId, slot: null })).status, 201)
    const suffixe = octets.subarray(0, 5).toString() === '%PDF-' ? '.pdf' : '.webp'
    const depot = await appeler(api + '/' + documentId + '/fichier', octets, {
      'x-document-version': '1', 'x-document-file-id': randomUUID(), 'x-document-nom-original': title + suffixe
    })
    assert.equal(depot.status, 200, await depot.clone().text())
    const { version } = await depot.json()
    if (etat === 'brouillon') return
    const pub = await appeler(api + '/actions', { action: 'publier', documentId, version,
      ...(etat === 'programme' && { startAt: '2027-01-08T14:00:00.000Z' }) })
    assert.equal(pub.status, 200, await pub.clone().text())
  }

  const rubriques = '/api/admin/rubriques'
  const mixte = randomUUID()
  for (const [id, titre, rang] of [[mixte, 'Dossier mixte', 1], [randomUUID(), 'Espace vide', 0]]) {
    const { revision } = await (await appeler(rubriques)).json()
    assert.equal((await appeler(rubriques, { action: 'enregistrer_rubrique', id, revision,
      rubrique: { titre, rang, visible: true, debut: null, fin: null } })).status, 200)
  }
  await ajouter('loisirs.camps', 'Camp portrait', portrait)
  await ajouter('loisirs.camps', 'Camp paysage', paysage)
  await ajouter('restauration.fermetures', 'Fermeture de qualification', paysage)
  await ajouter('loisirs.ponctuel', 'Deux pages orientées', Buffer.from(pdfVierge(2)), mixte)
  await ajouter('loisirs.camps', 'Projet de séjour à préparer pour les prochaines vacances scolaires', portrait, undefined, 'brouillon')
  await ajouter('loisirs.camps', 'Séjour de printemps avec un titre long pour vérifier le retour à la ligne', paysage, undefined, 'programme')
  return { hote, origine, releverCatalogue }
}

function dimensions(navigateur, largeur, hauteur) {
  return navigateur.taille(largeur, hauteur).then(() =>
    attendre(navigateur.evaluer, `innerWidth === ${largeur} && innerHeight === ${hauteur}`, 'Taille de la fenêtre'))
}

async function verifierGrilles(navigateur, origine) {
  const { evaluer, naviguer, capture } = navigateur
  await naviguer(origine)
  await attendre(evaluer, 'Boolean(document.querySelector("main h1"))', 'Accueil local')
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method: 'POST',
    headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(connexion)}
  }).then(reponse => reponse.status)`, true), 200)
  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
  async function changerVue(nom) {
    const bouton = `[...document.querySelectorAll('#gestion-lateral nav button')]
      .find(bouton => bouton.textContent.trim() === ${JSON.stringify(nom)})`
    await evaluer(bouton + '.click()')
    await attendre(evaluer, `Boolean(document.querySelector('${grille} .planning-miniature')?.naturalWidth)`, nom)
  }
  for (const [largeur, hauteur, colonnes] of [[1440, 900, 3], [768, 1024, 2], [390, 844, 1]]) {
    await dimensions(navigateur, largeur, hauteur)
    const relever = async (nom, compte) => {
      await changerVue(nom)
      await attendre(evaluer, `document.querySelector('${grille}').childElementCount === ${compte}`, 'Toutes les cartes de ' + nom)
      await evaluer(`document.querySelectorAll('${grille} img').forEach(image => image.loading = 'eager')`)
      await attendre(evaluer, `[...document.querySelectorAll('${grille} img')].every(image => image.naturalWidth)`,
        'Miniatures de ' + nom)
      return JSON.parse(await evaluer(`JSON.stringify((() => {
        const grille = document.querySelector('${grille}');
        const carte = grille.firstElementChild;
        const style = getComputedStyle(carte);
        const titre = getComputedStyle(carte.querySelector('h2'));
        return { colonnes: getComputedStyle(grille).gridTemplateColumns.split(' ').length,
          largeur: carte.getBoundingClientRect().width, dimensions: [...grille.children].map(element => {
            const { width, height, y } = element.getBoundingClientRect();
            return { width, height, y };
          }), decor: [style.backgroundColor, style.border, style.borderRadius,
            style.padding, titre.fontFamily, titre.fontSize, getComputedStyle(grille).gap],
          sections: [...grille.children].every(element => element.matches('section.gestion-carte')),
          debordement: document.documentElement.scrollWidth > innerWidth };
      })())`))
    }
    const avant = await relever(restauration, 3)
    await capture('lot01-admin-restauration-' + largeur)
    const apres = await relever(loisirs, 7)
    await capture('lot01-admin-loisirs-' + largeur)
    if (largeur === 1440) {
      await evaluer(`document.querySelector('${grille}').children[3].scrollIntoView({ behavior: 'instant' })`)
      await capture('audit-grille-loisirs-rangees-suivantes')
      await evaluer("window.scrollTo({ top: 0, behavior: 'instant' })")
    }
    assert.deepEqual(apres.decor, avant.decor)
    assert(Math.abs(apres.largeur - avant.largeur) <= 1)
    assert.equal(apres.colonnes, colonnes)
    assert.equal(avant.colonnes, colonnes)
    assert(apres.sections && avant.sections && !apres.debordement && !avant.debordement)
    for (const [section, resultat] of [[restauration, avant], [loisirs, apres]]) {
      const [reference] = resultat.dimensions
      assert(resultat.dimensions.every(({ width, height }) =>
        Math.abs(width - reference.width) < 1 && Math.abs(height - reference.height) < 1))
      if (section === loisirs) assert(new Set(resultat.dimensions.map(({ y }) => y)).size > 1)
      console.log(section, largeur, JSON.stringify(resultat.dimensions))
    }
  }
  await dimensions(navigateur, 1440, 900)
  const selecteur = titre => 'document.querySelector(' + JSON.stringify(carte(titre)) + ')'
  const vide = selecteur('Espace vide')
  const seul = selecteur('Dossier mixte')
  const camps = selecteur('Camps')
  assert(await evaluer(`${vide}.innerText.includes('Aucun contenu en ligne') &&
    Boolean(${seul}.querySelector('.gestion-espace-entete button[aria-label^="Modifier ·"] svg')) &&
    Boolean(${camps}.querySelector('.gestion-espace-entete button[aria-label*="ordre"] svg')) &&
    ${camps}.querySelectorAll('button.gestion-ligne[aria-label] svg').length === 4 &&
    ${vide}.nextElementSibling === ${seul}`))
  const actions = JSON.parse(await evaluer(`JSON.stringify([...document.querySelector('${grille}').previousElementSibling.querySelectorAll('button')]
    .map(bouton => bouton.textContent.trim()))`))
  assert.deepEqual(actions, ['Ajouter un document', 'Ajouter un nouvel espace', 'Gérer les espaces'])

  await evaluer(`${camps}.querySelector('.gestion-espace-entete button[aria-label*="ordre"]').click()`)
  const modaleOrdre = 'document.querySelector(".gestion-modale[open]")'
  await attendre(evaluer, `${modaleOrdre}?.querySelectorAll('ol > li').length === 2`, 'Les deux camps sont réorganisables')
  assert(await evaluer(`${modaleOrdre}.querySelector('ol li').textContent.includes('Camp portrait')`))
  await evaluer(`${modaleOrdre}.querySelector('ol button[aria-label^="Descendre"]').click()`)
  await evaluer(`${modaleOrdre}.querySelector('button.bouton-action').click()`)
  await attendre(evaluer, `!${modaleOrdre} && ${camps}.querySelector('.gestion-ligne strong')?.textContent === 'Camp paysage'`,
    'Nouvel ordre affiché')
  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord après rechargement')
  await changerVue(loisirs)
  await attendre(evaluer, `${camps}.querySelector('.gestion-ligne strong')?.textContent === 'Camp paysage'`, 'Ordre conservé après rechargement')
}

async function verifierModales(navigateur, origine) {
  const { evaluer, naviguer, capture, touche } = navigateur
  async function ouvrirModale(route, cible, pages) {
    await naviguer(origine + route)
    await attendre(evaluer, `location.pathname === ${JSON.stringify(route)} && Boolean(${cible}?.querySelector('img')?.naturalWidth)`,
      'Miniature publique')
    await evaluer(cible + '.focus()')
    await touche('Enter')
    await attendre(evaluer, `(() => {
      const images = [...document.querySelectorAll('.planning-agrandissement[open] img')];
      return images.length === ${pages} && images.every(image => image.naturalWidth && image.style.getPropertyValue('--planning-ratio-image'));
    })()`, 'Toutes les pages chargées')
  }
  async function mesurer() {
    return JSON.parse(await evaluer(`JSON.stringify((() => {
      const dialogue = document.querySelector('.planning-agrandissement[open]');
      const zone = dialogue.querySelector('.carousel');
      const cadre = dialogue.getBoundingClientRect();
      const contenu = zone.getBoundingClientRect();
      const images = [...zone.querySelectorAll('img')].map(img => {
        const rect = img.getBoundingClientRect();
        return [rect.width, rect.height, img.naturalWidth / img.naturalHeight, rect.left >= contenu.left - 1 &&
          rect.right <= contenu.left + zone.clientWidth + 1];
      });
      return { largeur: cadre.width, hauteur: cadre.height, largeurZone: zone.clientWidth, hauteurZone: zone.clientHeight, images,
        avecZoom: [...dialogue.querySelectorAll('button')].some(bouton => bouton.textContent.trim() === 'Zoom'),
        centre: Math.abs(cadre.left + cadre.width / 2 - innerWidth / 2) <= 1,
        dedans: cadre.top >= 0 && cadre.bottom <= innerHeight && cadre.left >= 0 && cadre.right <= innerWidth,
        defilement: zone.scrollHeight > zone.clientHeight + 1, deborde: zone.scrollWidth > zone.clientWidth + 1 };
    })())`))
  }
  async function controles(forme, ecrans) {
    let mesureBureau
    for (const [largeur, hauteur] of ecrans) {
      await dimensions(navigateur, largeur, hauteur)
      const mesure = await mesurer()
      assert(mesure.centre && mesure.dedans && !mesure.avecZoom && !mesure.deborde, JSON.stringify(mesure))
      for (const [w, h, ratio, dedans] of mesure.images) {
        assert(w > 0 && h > 0 && dedans && Math.abs(w / h - ratio) < 0.02, JSON.stringify(mesure))
        assert(h <= mesure.hauteurZone + 1 || mesure.defilement)
      }
      assert(mesure.largeurZone - Math.max(...mesure.images.map(([w]) => w)) <= 2, JSON.stringify(mesure))
      if (largeur === 1440) mesureBureau = mesure
      await capture('lot01-modale-' + forme + '-' + largeur)
    }
    return mesureBureau
  }
  const tailles = [[1440, 900], [768, 1024], [390, 844], [844, 390]]
  await dimensions(navigateur, ...tailles[0])
  const ouvertures = `[...document.querySelectorAll('main .planning-miniature-container')].find(e => e.querySelector('img').src.includes('/date-'))`
  await ouvrirModale('/AccueilDeLoisirs', ouvertures, 1)
  const portrait = await controles('portrait', tailles)
  assert(portrait.images[0][2] < 1 && portrait.largeur < 720 && !portrait.defilement)
  await touche('Escape')
  await attendre(evaluer, 'document.activeElement === ' + ouvertures, 'Échap rend le focus')

  const menu = 'document.querySelector("main .planning-miniature-container")'
  await ouvrirModale('/RestaurantScolaire', menu, 1)
  const paysage = await controles('paysage', tailles)
  assert(paysage.images[0][2] > 1 && paysage.largeur > portrait.largeur && !paysage.defilement)
  await evaluer('document.querySelector(".planning-agrandissement[open] .close-btn").click()')
  await attendre(evaluer, 'document.activeElement === ' + menu, 'La croix rend le focus')

  const mixte = 'document.querySelector(\'main section[aria-label="Dossier mixte"] .planning-miniature-container\')'
  await ouvrirModale('/AccueilDeLoisirs', mixte, 2)
  const bureau = await controles('multipages', tailles)
  assert(bureau.defilement && bureau.images[0][2] < 1 && bureau.images[1][2] > 1)
  await evaluer(`(() => { const zone = document.querySelector('.planning-agrandissement[open] .carousel');
    zone.scrollTop = zone.scrollHeight; return zone.scrollTop; })()`)
  assert(await evaluer(`(() => {
    const zone = document.querySelector('.planning-agrandissement[open] .carousel');
    const page = zone.lastElementChild.querySelector('img').getBoundingClientRect();
    const cadre = zone.getBoundingClientRect();
    return page.top >= cadre.top - 1 && page.bottom <= cadre.bottom + 1;
  })()`))
  await capture('lot01-modale-derniere-page')
}

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' partage la grille documentaire et adapte les modales publiques aux pages', { timeout: 125000 }, async t => {
    const { origine } = await peupler(t)
    const navigateur = await ouvrir(t, moteur)
    await verifierGrilles(navigateur, origine)
    await verifierModales(navigateur, origine)
  })
}

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' gère les espaces en modale, conserve le coupon et annule les changements locaux', { timeout: 125000 }, async t => {
    const { origine, releverCatalogue: fixtureEtat } = await peupler(t)
    const navigateur = await ouvrir(t, moteur)
    const { evaluer, naviguer, capture } = navigateur
    await naviguer(origine)
    await attendre(evaluer, 'Boolean(document.querySelector("main h1"))', 'Accueil local')
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(connexion)}
    }).then(reponse => reponse.status)`, true), 200)
    const cliquer = (selecteur, libelle) => evaluer(`[...document.querySelectorAll(${JSON.stringify(selecteur)})]
      .find(bouton => bouton.textContent.trim() === ${JSON.stringify(libelle)}).click()`)
    const navigation = '#gestion-lateral nav button'
    const modale = '.gestion-modale[open]'
    const liste = modale + ' ul[aria-label="Espaces du centre de loisirs"]'
    const bouton = (libelle, selecteur = modale + ' button') => cliquer(selecteur, libelle)
    const action = texte => evaluer(`document.querySelector(${JSON.stringify(liste + ' button[aria-label="' + texte + '"]')}).click()`)
    const commutateur = liste + ' [role=switch][aria-label="Activer Inscriptions au centre de loisirs"]'
    const basculerInscriptions = () => evaluer(`document.querySelector(${JSON.stringify(commutateur)}).click()`)
    const modal = 'document.querySelector(' + JSON.stringify(modale) + ')'
    const carteInscriptions = 'document.querySelector(' + JSON.stringify(carte('Inscriptions au centre de loisirs')) + ')'
    const gestion = async (taille = 7) => {
      await bouton('Gérer les espaces', '.gestion-contenu button')
      await attendre(evaluer, `document.querySelector(${JSON.stringify(liste)})?.childElementCount === ${taille}`, 'Tous les espaces')
    }
    const admin = async () => {
      await naviguer(origine + '/administration')
      await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
      await bouton(loisirs, navigation)
      await attendre(evaluer, `Boolean(document.querySelector('${grille} .planning-miniature'))`, 'Centre de loisirs')
    }

    await dimensions(navigateur, 1440, 900)
    await admin()
    await gestion()
    await attendre(evaluer, `getComputedStyle(${modal}.querySelector('.bouton-action')).backgroundColor ===
      getComputedStyle(document.querySelector('.gestion-contenu .bouton-action')).backgroundColor`, 'Bouton principal de la charte')
    assert.equal(await evaluer(`document.querySelectorAll(${JSON.stringify(liste + ' button[aria-label^="Supprimer "]')}).length`), 3)
    assert.equal(await evaluer(`document.querySelectorAll(${JSON.stringify(liste + ' button[aria-label^="Modifier "]')}).length`), 3)
    for (const [largeur, hauteur] of [[1440, 900], [768, 1024], [390, 844], [320, 680]]) {
      await dimensions(navigateur, largeur, hauteur)
      const mesures = JSON.parse(await evaluer(`JSON.stringify((() => {
        const dialogue = ${modal};
        const r = dialogue.getBoundingClientRect();
        const contenu = dialogue.querySelector('.gestion-modale-contenu');
        const pied = dialogue.querySelector('.gestion-modale-pied');
        const lignes = [...dialogue.querySelectorAll('.gestion-espaces-ligne')];
        const col = lignes.map(ligne => ligne.querySelector('[role=switch]').getBoundingClientRect().left);
        const ascenseurs = [...dialogue.querySelectorAll('*')].filter(el => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY)
          && el.scrollHeight > el.clientHeight + 1);
        const yPied = pied.getBoundingClientRect().top;
        contenu.scrollTop = contenu.scrollHeight;
        const piedStable = pied.getBoundingClientRect().top === yPied;
        contenu.scrollTop = 0;
        return { largeur: r.width, dedans: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
          pasDeDebordement: contenu.scrollWidth <= contenu.clientWidth,
          colonneStable: Math.max(...col) - Math.min(...col) < 1,
          piedStable, seulAscenseur: ascenseurs.every(element => element === contenu),
          sansEtoile: !dialogue.querySelector('.gestion-modale-entete > svg'),
          flechesVerticales: lignes.every(ligne => {
            const [haut, bas] = ligne.querySelectorAll('.gestion-espaces-fleches button');
            return haut.getBoundingClientRect().bottom < bas.getBoundingClientRect().top;
          }) };
      })())`))
      assert.equal(mesures.largeur, largeur === 1440 ? 750 : largeur === 768 ? 744 : largeur - 24)
      assert(Object.entries(mesures).filter(([cle]) => cle !== 'largeur').every(([, valeur]) => valeur), JSON.stringify(mesures))
      await capture('lot02-refonte-espaces-' + largeur)
    }
    await action('Monter Dossier mixte')
    await basculerInscriptions()
    assert(await evaluer(`!document.querySelector(${JSON.stringify(commutateur)}).checked && Boolean(${carteInscriptions})`))
    await bouton('Annuler')
    await attendre(evaluer, `!${modal}`, 'Annulation')
    await gestion()
    const titres = () => evaluer(`JSON.stringify([...document.querySelectorAll(${JSON.stringify(liste + ' > li strong')})].map(titre => titre.textContent))`)
    assert.equal(JSON.parse(await titres()).at(-1), 'Dossier mixte')
    assert(await evaluer(`document.querySelector(${JSON.stringify(commutateur)}).checked`))
    await basculerInscriptions()
    await action('Monter Espace vide')
    await action('Monter Espace vide')
    await action('Monter Dossier mixte')
    await action('Monter Dossier mixte')
    assert.deepEqual(JSON.parse(await titres()).slice(3), ['Espace vide', 'Dossier mixte', 'Inscriptions au centre de loisirs', 'Camps'])
    await bouton('Enregistrer')
    await attendre(evaluer, `!${modal} && !${carteInscriptions}`, 'Espace inactif retiré de la grille')
    await naviguer(origine + '/AccueilDeLoisirs')
    await attendre(evaluer, 'location.pathname === "/AccueilDeLoisirs" && Boolean(document.querySelector("main section[aria-label=\\"Dossier mixte\\"] img"))',
      'Espace personnalisé et ordre diffusés')
    assert(await evaluer(`(() => {
      const centre = document.querySelector('.plannings-container');
      const mixte = centre.querySelector('section[aria-label="Dossier mixte"]');
      const camps = centre.querySelector('section[aria-label="Camps"]');
      return Boolean(camps && (mixte.compareDocumentPosition(camps) & Node.DOCUMENT_POSITION_FOLLOWING))
        && !document.querySelector('main section[aria-label="Informations pour les inscriptions"]')
        && document.querySelectorAll('main a[href="/docs/CouponInscription.pdf"][download]').length === 1;
    })()`))
    await admin()
    assert.equal(await evaluer('Boolean(' + carteInscriptions + ')'), false)
    await gestion()
    await capture('lot02-refonte-espace-inactif')
    const confirmation = 'dialog.gestion-confirmation[open]'
    const catalogueAvant = fixtureEtat()
    const ouvrirConfirmation = async () => {
      await action('Supprimer Espace vide')
      await attendre(evaluer, `Boolean(document.querySelector('${confirmation}'))`, 'Confirmation intégrée')
    }
    await ouvrirConfirmation()
    assert((await evaluer(`document.querySelector('${confirmation}').textContent`)).includes('Espace vide'))
    await bouton('Annuler', confirmation + ' button')
    await attendre(evaluer, `!document.querySelector('${confirmation}')`, 'Confirmation annulée')
    assert(JSON.parse(await titres()).includes('Espace vide'))
    await ouvrirConfirmation()
    await bouton('Supprimer l’espace', confirmation + ' button')
    await attendre(evaluer, `!document.querySelector('${confirmation}')`, 'Suppression proposée')
    assert(!JSON.parse(await titres()).includes('Espace vide'))
    assert.deepEqual(fixtureEtat(), catalogueAvant)
    await bouton('Annuler')
    await attendre(evaluer, `!${modal}`, 'Gestion des espaces annulée')
    await gestion()
    assert(JSON.parse(await titres()).includes('Espace vide'))
    assert.deepEqual(fixtureEtat(), catalogueAvant)
    await basculerInscriptions()
    await action('Supprimer Espace vide')
    await attendre(evaluer, `Boolean(document.querySelector('${confirmation}'))`, 'Confirmation de suppression')
    await bouton('Supprimer l’espace', confirmation + ' button')
    await bouton('Enregistrer')
    await attendre(evaluer, `!${modal} && Boolean(${carteInscriptions})`, 'Réactivation')
    await gestion(6)
    assert(!JSON.parse(await titres()).includes('Espace vide'))
    await naviguer(origine + '/AccueilDeLoisirs')
    await attendre(evaluer, 'Boolean(document.querySelector(\'main section[aria-label="Informations pour les inscriptions"] img\'))',
      'La publication dynamique reprend après réactivation')
  })
}

test('Chrome modifie puis supprime l’ancien espace Inscriptions et redémarre avec le même catalogue', { timeout: 90000 }, async t => {
  let documentAssocie
  const objetsAssocies = new Map()
  const fixture = await lancerRecetteLocale({
    modeCatalogue: 'v3', pdfHistoriques: true, cataloguePublic: true,
    preparerCatalogue(catalogue, objets) {
      catalogue.schemaVersion = 3
      catalogue.espacesLoisirs = { ordre: [...Object.keys(standardsLoisirs), inscriptionsLoisirs], inactifs: [inscriptionsLoisirs] }
      documentAssocie = ajouterInscriptionHistorique(catalogue, objets, {
        titre: 'Brouillon de juillet', octets: paysage, etat: 'brouillon'
      })
      const chemin = Object.values(catalogue.files).find(fichier => fichier.documentId === documentAssocie).pathname
      objetsAssocies.set(chemin, objets.get(chemin))
    }
  })
  t.after(() => fixture.hote.close())
  const navigateur = await ouvrir(t, 'chrome')
  const { naviguer, evaluer, capture, touche } = navigateur
  const bouton = (libelle, racine = 'document') => `[...${racine}.querySelectorAll('button')]
    .find(bouton => bouton.textContent.trim() === ${JSON.stringify(libelle)})`
  const modal = 'document.querySelector("dialog.gestion-modale-espaces[open]")'
  const confirmation = 'document.querySelector("dialog.gestion-confirmation[open]")'
  async function ouvrirEspaces(origine) {
    await naviguer(origine)
    await attendre(evaluer, 'Boolean(document.querySelector("main h1"))', 'Accueil local')
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method:'POST',
      headers:{ 'content-type':'application/json' }, body:${JSON.stringify(connexion)}
    }).then(rep => rep.status)`, true), 200)
    await naviguer(origine + '/administration')
    await attendre(evaluer, 'Boolean(' + bouton(loisirs) + ')', 'Navigation Centre de loisirs')
    await evaluer(bouton(loisirs) + '.click()')
    await attendre(evaluer, 'Boolean(' + bouton('Gérer les espaces') + ')', 'Bouton des espaces')
    await evaluer(bouton('Gérer les espaces') + '.click()')
    await attendre(evaluer, modal + '?.querySelectorAll("[role=switch]").length >= 4', 'Liste des espaces')
  }
  const actions = (action, titre) => `document.querySelector(${JSON.stringify('button[aria-label="' + action + titre + '"]')})`
  const origine = fixture.origine
  const titreAncien = 'Inscriptions au centre de loisirs'
  const titreRenomme = 'Ancien espace Inscriptions'
  await ouvrirEspaces(origine)
  await dimensions(navigateur, 1440, 900)
  assert(await evaluer(`Boolean(${actions('Supprimer ', titreAncien)})`))
  await evaluer(actions('Modifier ', titreAncien) + '.click()')
  await attendre(evaluer, 'Boolean(document.querySelector("#rubrique-titre"))', 'Édition d’Inscriptions')
  await evaluer(`document.querySelector('#rubrique-titre').value = ${JSON.stringify(titreRenomme)}`)
  await capture('inscriptions-modification')
  await evaluer(bouton('Appliquer à la liste', modal) + '.click()')
  await evaluer(bouton('Enregistrer', modal) + '.click()')
  await attendre(evaluer, '!' + modal, 'Modification enregistrée')
  assert.equal(fixture.releverCatalogue().espacesLoisirs.inscriptions.titre, titreRenomme)
  assert.equal(fixture.releverCatalogue().espacesLoisirs.inscriptions.visible, false)

  await evaluer(bouton('Gérer les espaces') + '.click()')
  await attendre(evaluer, `Boolean(${actions('Supprimer ', titreRenomme)})`, 'Corbeille de l’espace personnalisé')
  await capture('inscriptions-personnalise')
  const declencheur = actions('Supprimer ', titreRenomme)
  await evaluer(`${declencheur}.focus(); ${declencheur}.click()`)
  await attendre(evaluer, `Boolean(${confirmation})`, 'Suppression dans une confirmation intégrée')
  assert(await evaluer(`${confirmation}.textContent.includes(${JSON.stringify(titreRenomme)})`))
  assert.deepEqual(await evaluer(`Array.from(${confirmation}.querySelectorAll('p'), p => p.textContent)`), [
    `Êtes-vous sûr de vouloir supprimer l’espace « ${titreRenomme} » ?`,
    'Les documents associés seront placés dans la corbeille pendant 7 jours. Les documents partagés avec d’autres espaces seront conservés.',
    'La suppression sera effective après enregistrement.',
  ])
  await capture('suppression-espace-1440')
  await touche('Escape')
  await attendre(evaluer, `!${confirmation} && Boolean(${modal})`, 'Échap ferme uniquement la confirmation')
  await attendre(evaluer, `document.activeElement === ${declencheur}`, 'Le focus revient à la corbeille')
  await dimensions(navigateur, 390, 844)
  await evaluer(declencheur + '.click()')
  await attendre(evaluer, `Boolean(${confirmation})`, 'Confirmation mobile')
  assert(await evaluer(`(() => { const r = ${confirmation}.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      ${confirmation}.querySelector('.gestion-modale-pied').scrollWidth <= ${confirmation}.clientWidth; })()`))
  await capture('suppression-espace-390')
  await evaluer(bouton('Supprimer l’espace', confirmation) + '.click()')
  assert.equal(fixture.releverCatalogue().documents[documentAssocie].trash, null)
  await evaluer(bouton('Enregistrer', modal) + '.click()')
  await attendre(evaluer, '!' + modal, 'Suppression enregistrée')
  const dernier = fixture.releverCatalogue()
  assert.equal(dernier.espacesLoisirs.inscriptions, null)
  assert.equal(dernier.documents[documentAssocie].draft.title, 'Brouillon de juillet')
  assert(dernier.documents[documentAssocie].trash)
  await new Promise(resolve => fixture.hote.close(resolve))

  const reprise = await lancerRecetteLocale({
    modeCatalogue: 'v3', pdfHistoriques: true, cataloguePublic: true,
    preparerCatalogue(catalogue, objets) {
      Object.assign(catalogue, dernier)
      for (const [chemin, octets] of objetsAssocies) objets.set(chemin, octets)
    }
  })
  t.after(() => reprise.hote.close())
  await dimensions(navigateur, 1440, 900)
  await ouvrirEspaces(reprise.origine)
  assert.equal(await evaluer(modal + '.querySelectorAll("[role=switch]").length'), 4)
  assert(await evaluer(`!${modal}.textContent.includes(${JSON.stringify(titreRenomme)})`))
  await capture('inscriptions-supprime-apres-redemarrage')
  await evaluer(bouton('Annuler', modal) + '.click()')
  await evaluer(bouton('Corbeille', 'document.querySelector("#gestion-lateral")') + '.click()')
  const corbeille = `document.querySelector('[aria-label="Documents en corbeille"]')`
  await attendre(evaluer, `Boolean(${corbeille}?.textContent.includes('Brouillon de juillet'))`,
    'Brouillon en corbeille après redémarrage')
  await evaluer(bouton('Restaurer', corbeille) + '.click()')
  const restauration = 'document.querySelector("dialog[open]")'
  await attendre(evaluer, `Boolean(${restauration}) && ${restauration}.textContent.includes('La restauration ne remettra pas le document en ligne.')`, 'Restauration privée')
  await evaluer(bouton('Restaurer le document', restauration) + '.click()')
  await attendre(evaluer, `${corbeille}?.textContent.includes('Le document a été restauré.')`,
    'Brouillon restauré')
  assert(!reprise.releverCatalogue().documents[documentAssocie].trash)
  assert.equal(reprise.releverCatalogue().espacesLoisirs.inscriptions, null)
  await naviguer(reprise.origine + '/AccueilDeLoisirs')
  await attendre(evaluer, 'Boolean(document.querySelector("main a[href=\\"/docs/CouponInscription.pdf\\"]"))', 'Coupon historique')
  const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll('main a[href^="/docs/"]')]
    .map(lien => lien.getAttribute('href')))`))
  for (const nom of ['CouponInscription.pdf', 'DossierInscription.pdf', 'FicheSanitaire.pdf', 'ReglementInterieurCentre.pdf']) {
    assert.equal(liens.filter(lien => lien === '/docs/' + nom).length, 1)
  }
})

const racineRepli = process.env.FR_CANDIDAT_REPLI
for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' vérifie le socle d’import dans chaque destination documentaire', { timeout: 180000 }, async t => {
    const { origine, releverCatalogue } = await peupler(t)
    const navigateur = await ouvrir(t, moteur)
    const { naviguer, evaluer, capture, touche } = navigateur
    await naviguer(origine)
    await attendre(evaluer, 'Boolean(document.querySelector("main h1"))', 'Accueil local')
    await dimensions(navigateur, 1440, 900)
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(connexion)}
    }).then(reponse => reponse.status)`, true), 200)
    await naviguer(origine + '/administration')
    await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
    const cliquer = (texte, racine = 'document') => evaluer(`[...${racine}.querySelectorAll('button')]
      .find(bouton => bouton.textContent.trim() === ${JSON.stringify(texte)}).click()`)
    const dialogue = 'document.querySelector("dialog[open]")'
    const titre = 'document.querySelector("#document-titre")'
    await cliquer(loisirs, 'document.querySelector("#gestion-lateral")')
    const carteHistorique = `document.querySelector(${JSON.stringify(carte('Inscriptions au centre de loisirs'))})`
    for (let ouverture = 0; ouverture < 2; ouverture++) {
      await attendre(evaluer, `Boolean(${carteHistorique}?.querySelector('button.gestion-crayon'))`, 'Document historique existant')
      await evaluer(carteHistorique + ".querySelector('button.gestion-crayon').click()")
      await attendre(evaluer, `Boolean(${titre} && !${titre}.matches(':disabled'))`, 'Réouverture d’Inscriptions')
      assert.equal(await evaluer(titre + '.value'), 'Inscription dynamique de qualification')
      assert(await evaluer(`${dialogue}.textContent.includes('Nom original indisponible')`))
      await touche('Escape')
      await attendre(evaluer, '!' + dialogue, 'Fermeture de l’éditeur historique')
    }
    const pdf = Buffer.from(pdfVierge(2)).toString('base64')
    const importer = nom => evaluer(`(() => {
      const octets = Uint8Array.from(atob(${JSON.stringify(pdf)}), lettre => lettre.charCodeAt(0));
      const transfert = new DataTransfer();
      transfert.items.add(new File([octets], ${JSON.stringify(nom)}, {type:'application/pdf'}));
      const champ = document.querySelector('#document-fichier');
      champ.files = transfert.files;
      champ.dispatchEvent(new Event('change', {bubbles:true}));
    })()`)
    const cas = [
      [restauration, 'restauration.menus'], [restauration, 'restauration.allergenes'],
      [restauration, 'restauration.fermetures'], [loisirs, 'loisirs.mercredis'],
      [loisirs, 'loisirs.vacances'], [loisirs, 'loisirs.ouvertures'],
      [loisirs, 'loisirs.camps'],
      [loisirs, 'loisirs.ponctuel'], ['Documents administratifs', 'administratif']
    ]
    for (const [vue, categorie] of cas) {
      await cliquer(vue, 'document.querySelector("#gestion-lateral")')
      if (categorie === 'loisirs.ponctuel') {
        await attendre(evaluer, `Boolean(document.querySelector(${JSON.stringify(carte('Espace vide'))}))`, 'Espace personnalisé')
        await cliquer('Ajouter', `document.querySelector(${JSON.stringify(carte('Espace vide'))})`)
      } else if (categorie === 'administratif') {
        const documentFixe = `[...document.querySelectorAll('.gestion-documents-pages button')].find(bouton => !bouton.disabled)`
        await attendre(evaluer, `Boolean(${documentFixe})`, 'Document administratif à emplacement fixe')
        await evaluer(documentFixe + '.click()')
      } else {
        await attendre(evaluer, '[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Ajouter un document")',
          'Accès à l’éditeur de ' + categorie)
        await cliquer('Ajouter un document')
      }
      await attendre(evaluer, `Boolean(${titre} && !${titre}.matches(':disabled'))`, 'Éditeur prêt')
      if (!['administratif', 'loisirs.ponctuel'].includes(categorie)) {
        await evaluer(`(() => {
          const champ = document.querySelector('#document-categorie');
          champ.value = ${JSON.stringify(categorie)};
          champ.dispatchEvent(new Event('change', {bubbles:true}));
        })()`)
      }
      const nom = 'Été – programme détaillé (' + categorie + ').pdf'
      await importer('Épreuve à remplacer.pdf')
      assert.equal(await evaluer(titre + '.value'), 'Épreuve à remplacer')
      await importer(nom)
      assert.equal(await evaluer(titre + '.value'), nom.slice(0, -4))
      await evaluer(`(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(${titre}, ${JSON.stringify('Titre choisi ' + categorie)});
        ${titre}.dispatchEvent(new Event('input', {bubbles:true}));
      })()`)
      await cliquer('Prévisualiser', dialogue)
      await attendre(evaluer, 'Boolean(document.querySelector(".atelier-documents-apercu"))', 'Aperçu de ' + categorie)
      assert.equal(await evaluer(titre + '.value'), 'Titre choisi ' + categorie)
      assert(await evaluer(`document.querySelector('.atelier-documents-apercu').textContent.includes(${JSON.stringify(nom)})`))
      assert(await evaluer('!document.querySelector(".atelier-documents-apercu :is(object,embed,iframe)")'))
      if (categorie === 'administratif') {
        const href = await evaluer('document.querySelector(".atelier-documents-apercu a").href')
        assert.equal(await evaluer(`fetch(${JSON.stringify(href)}).then(rep => rep.headers.get("content-type"))`, true), 'application/pdf')
      } else {
        await attendre(evaluer, 'Boolean(document.querySelector(".atelier-documents-apercu img")?.naturalWidth)', 'WebP de ' + categorie)
        const href = await evaluer('document.querySelector(".atelier-documents-apercu img").src')
        assert.equal(await evaluer(`fetch(${JSON.stringify(href)}).then(rep => rep.headers.get("content-type"))`, true), 'image/webp')
      }
      if (['restauration.menus', 'loisirs.vacances', 'administratif'].includes(categorie)) {
        await evaluer('document.querySelector(".atelier-documents-apercu details").open = true')
        await capture('audit-apercu-' + categorie)
      }
      await cliquer(categorie === 'administratif' ? 'Publier les modifications' : 'Publier maintenant', dialogue)
      await attendre(evaluer, `${dialogue}.textContent.includes("Publication enregistrée.")`, 'Publication de ' + categorie)
      const etat = await releverCatalogue()
      const document = Object.values(etat.documents).find(doc => doc.current?.title === 'Titre choisi ' + categorie)
      assert.ok(document, 'Publication retrouvée dans le catalogue')
      assert.equal(document.category, categorie)
      assert.equal(Boolean(document.current.dossier?.pages.length), categorie !== 'administratif')
      await touche('Escape')
      await attendre(evaluer, '!' + dialogue, 'Fermeture de l’éditeur')
    }
  })
}

if (racineRepli) {
  test('Chrome revient à la présentation compatible puis à la refonte sur le même catalogue', async t => {
    const { hote, origine, releverCatalogue } = await peupler(t)
    const navigateur = await ouvrir(t, 'chrome')
    const { evaluer, naviguer } = navigateur
    await naviguer(origine)
    await attendre(evaluer, 'Boolean(document.querySelector("main h1"))', 'Accueil local')
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(connexion)}
    }).then(reponse => reponse.status)`, true), 200)
    const route = '/api/admin/rubriques'
    const lire = async () => JSON.parse(await evaluer(`fetch('${route}').then(rep => rep.text())`, true))
    const ecrire = commande => evaluer(`fetch('${route}', { method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': '${randomUUID()}' },
      body: ${JSON.stringify(JSON.stringify(commande))}
    }).then(rep => rep.status)`, true)
    const depart = await lire()
    const dossierMixte = depart.espaces.find(espace => espace.titre === 'Dossier mixte').id
    const espaces = depart.espaces.filter(espace => espace.id !== dossierMixte).map(({ id, standard, titre, actif, debut, fin }) => ({
      id, actif: id === 'loisirs.inscriptions' ? false : actif, ...(standard ? {} : { titre, debut, fin })
    }))
    assert.equal(await ecrire({ action: 'configurer_espaces', revision: depart.revision, espaces, suppressions: [dossierMixte] }), 200)
    assert(Object.values(releverCatalogue().documents).some(document => document.anciennesVersions?.some(version => version.corbeilleLe)))
    const apres = await lire()
    const titre = 'Espace créé après enregistrement'
    assert.equal(await ecrire({ action: 'enregistrer_rubrique', id: randomUUID(), revision: apres.revision,
      rubrique: { titre, rang: 99, visible: true, debut: null, fin: null } }), 200)
    const etatDocumentaire = () => {
      const { espacesLoisirs, rubriques, documents, files } = releverCatalogue()
      return { espacesLoisirs, rubriques, documents, files }
    }
    const reference = etatDocumentaire()
    const servirCourant = hote.listeners('request')[0]
    const servirRepli = creerHoteDocumentaire({ racine: racineRepli, cataloguePublic: true }).listeners('request')[0]
    let repli = true
    hote.removeListener('request', servirCourant)
    hote.on('request', (requete, reponse) => {
      const chemin = new URL(requete.url, origine).pathname
      const origineCourante = ['/api', '/docs'].some(prefixe => chemin === prefixe || chemin.startsWith(prefixe + '/'))
      return (repli && !origineCourante ? servirRepli : servirCourant)(requete, reponse)
    })
    for (const attenteRepli of [true, false]) {
      repli = attenteRepli
      await naviguer(origine + '/administration')
      await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
      const centre = `[...document.querySelectorAll('#gestion-lateral nav button')].find(b => b.textContent.trim() === 'Centre de loisirs')`
      await attendre(evaluer, 'Boolean(' + centre + ')', 'Navigation Centre de loisirs')
      await evaluer(centre + '.click()')
      await attendre(evaluer, `[...document.querySelectorAll('${grille} strong, ${grille} h2')].some(e => e.textContent === ${JSON.stringify(titre)})`,
        'Modification ultérieure relue')
      await evaluer(`[...document.querySelectorAll('.gestion-contenu button')].find(b => b.textContent.trim() === 'Gérer les espaces').click()`)
      await attendre(evaluer, `document.querySelectorAll('.gestion-modale[open] ul > li').length === 7`, 'Liste conservée')
      assert.equal(await evaluer('Boolean(document.querySelector(".gestion-modale[open] input[role=switch]"))'), !attenteRepli)
      assert.deepEqual(etatDocumentaire(), reference)
      await naviguer(origine + '/AccueilDeLoisirs')
      await attendre(evaluer, 'Boolean(document.querySelector("main .plannings-container .planning-miniature"))', 'Page publique compatible')
      assert.equal(await evaluer('Boolean(document.querySelector(\'main section[aria-label="Informations pour les inscriptions"]\'))'), false)
      assert.equal(await evaluer('document.querySelectorAll(\'main a[href="/docs/CouponInscription.pdf"][download]\').length'), 1)
    }
  })
}
