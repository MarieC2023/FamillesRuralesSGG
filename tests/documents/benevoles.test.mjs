import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { pageBenevolesHistorique } from '../../shared/benevoles-historiques.js'
import { imagesEditoriales, lienEditorialValide, pageEditorialeValide } from '../../shared/contenu-editorial.js'
import { deposerImageBenevoles, fichierBenevoles, lireBenevoles, lireVersionBenevoles, modifierBenevoles } from '../../server/documents/benevoles.js'
import { catalogueVide, referencesFichiers } from '../../server/documents/catalogue.js'
import { lireIndicateursStockage } from '../../server/documents/indicateurs-stockage.js'
import { preparerVersionsExpirees } from '../../server/documents/nettoyage.js'
import { id, portMemoire } from './fixtures.mjs'

const instant = '2027-01-05T12:00:00.000Z'
const apres = '2027-01-13T12:00:00.000Z'
const acteur = id(80)
const webp = await readFile(new URL('../../src/assets/benevoles2.webp', import.meta.url))

function creerBanc() {
  const etat = portMemoire(catalogueVide(instant))
  const fichiers = new Map()
  const stockage = {
    ...etat, modeCatalogue: 'v3',
    async deposerFichier(pathname, octets) {
      assert(!fichiers.has(pathname))
      fichiers.set(pathname, octets)
    },
    async verifierDepot(pathname, attendu) {
      return fichiers.has(pathname) ? { ...attendu, etag: 'etag-' + attendu.sha256 } : null
    }
  }
  let operation = 180
  const contexte = { acteur, scopeKey: '2'.repeat(64), horloge: () => instant, autoriser: async () => true,
    optimiser: async entree => entree }
  return { stockage, contexte, lire: stockage.lireEtat, fichiers,
    modifier: (commande, operationId = id(++operation)) => modifierBenevoles(stockage, { ...contexte, commande, operationId }) }
}

test('Modèle éditorial historique, balisage structuré et liens bornés', () => {
  const page = pageBenevolesHistorique()
  assert(pageEditorialeValide(page))
  for (const lien of ['javascript:alert(1)', 'data:text/html,test', '//ailleurs.test/', '/\\ailleurs.test', 'http://exemple.test/']) {
    assert(!lienEditorialValide(lien))
  }
  assert(lienEditorialValide('/Contact'))
  assert(lienEditorialValide('https://exemple.test/'))
  page.sections[0].blocs.push({ type: 'script', fragments: [{ texte: 'invalide' }] })
  assert(!pageEditorialeValide(page))
})

test('Brouillon indépendant, concurrence, corbeille et récupération sans republication', async () => {
  const { lire, modifier } = creerBanc()
  assert.equal(lireBenevoles(lire(), false, instant).page, null)
  const initialisation = { action: 'initialiser', version: 0 }
  await modifier(initialisation)
  await modifier(initialisation)
  assert.equal(lire().documentEvents.length, 1)
  assert.deepEqual(lireBenevoles(lire(), false, instant).page, pageBenevolesHistorique())
  const page = pageBenevolesHistorique()
  page.titre = 'Une page modifiée'
  page.sections.reverse()
  page.sections.push({ id: 'section-test', visible: true, blocs: [{ type: 'ol', elements: [[{ texte: 'Information', gras: true }]] }],
    images: [], bouton: null })
  await modifier({ action: 'enregistrer', version: 1, page })
  await assert.rejects(modifier({ action: 'enregistrer', version: 1, page }), { code: 'CONFLIT_VERSION' })
  assert.equal(lireBenevoles(lire(), false, instant).page.titre, pageBenevolesHistorique().titre)
  await modifier({ action: 'publier', version: 2 })
  assert.deepEqual(lireBenevoles(lire(), false, instant).page, page)
  await modifier({ action: 'supprimer', section: 'section-test', version: 3 })
  const archive = lireBenevoles(lire(), true, instant).archives.find(archive => archive.corbeille)
  assert(archive)
  assert(lireBenevoles(lire(), false, instant).page.sections.some(section => section.id === 'section-test'))
  await modifier({ action: 'publier', version: 4 })
  await modifier({ action: 'restaurer', archive: archive.id, version: 5 })
  assert.equal(lireBenevoles(lire(), true, instant).page.sections.at(-1).visible, false)
  assert(!lireBenevoles(lire(), false, instant).page.sections.some(section => section.id === 'section-test'))
  const precedente = lireBenevoles(lire(), true, instant).archives.filter(archive => !archive.corbeille).at(-1)
  await modifier({ action: 'recuperer', archive: precedente.id, version: 6 })
  assert(lireBenevoles(lire(), true, instant).page.sections.some(section => section.id === 'section-test'))
  assert(!lireBenevoles(lire(), false, instant).page.sections.some(section => section.id === 'section-test'))
})

test('Image privée jusqu’à la publication et référence protégée pendant la conservation', async () => {
  const { stockage, contexte, lire, modifier } = creerBanc()
  await modifier({ action: 'initialiser', version: 0 })
  const commande = { sectionId: 'presentation', alt: 'Illustration de test', version: 1,
    source: { mediaType: 'image/webp', base64: webp.toString('base64') } }
  await assert.rejects(deposerImageBenevoles(stockage, { ...contexte, commande: { ...commande, source: { ...commande.source, mediaType: 'image/png' } },
    operationId: id(90) }), { code: 'TYPE_FICHIER_INVALIDE' })
  await deposerImageBenevoles(stockage, { ...contexte, commande, operationId: id(90) })
  const page = lireBenevoles(lire(), true, instant).page
  const fichier = page.sections[0].images.at(-1).reference
  assert(referencesFichiers(lire()).has(fichier))
  assert(fichierBenevoles(lire(), fichier, true, instant))
  assert.equal(fichierBenevoles(lire(), fichier, false, instant), null)
  await modifier({ action: 'publier', version: 2 })
  assert(fichierBenevoles(lire(), fichier, false, instant))
  page.sections[0].visible = false
  await modifier({ action: 'enregistrer', version: 3, page })
  await modifier({ action: 'publier', version: 4 })
  assert.equal(fichierBenevoles(lire(), fichier, false, instant), null)
  await preparerVersionsExpirees(stockage, { maintenant: apres, limite: 10 })
  assert(referencesFichiers(lire()).has(fichier))
  const mesure = await lireIndicateursStockage(stockage, { maintenant: apres, autoriser: () => false,
    autoriserEspace: espace => espace === 'benevoles', autoriserMaintenance: () => true, rapportMaintenance: true })
  assert.equal(mesure.repartitionMaintenance.imagesBenevoles, webp.byteLength)
});
test('Reprise du titre historique et de la publication sans changer la diffusion', async () => {
  const { lire, modifier } = creerBanc()
  await modifier({ action: 'initialiser', version: 0 })
  const originale = pageBenevolesHistorique()
  const page = pageBenevolesHistorique()
  page.titre = 'Titre récent'
  await modifier({ action: 'enregistrer', version: 1, page })
  await modifier({ action: 'publier', version: 2 })
  const historique = lireBenevoles(lire(), true, instant).archives.find(a => !a.corbeille)
  assert.deepEqual(lireVersionBenevoles(lire(), historique.id, instant), originale)
  assert.equal(lireVersionBenevoles(lire(), historique.id, apres), null)
  const brouillon = { ...page, sections: [...page.sections].reverse() }
  await modifier({ action: 'enregistrer', version: 3, page: brouillon })
  await modifier({ action: 'recuperer_titre', version: 4, archive: historique.id })
  assert.deepEqual(lireBenevoles(lire(), true, instant).page, { ...brouillon, titre: originale.titre })
  assert.deepEqual(lireBenevoles(lire(), false, instant).page, page)
  await modifier({ action: 'reprendre_publication', version: 5 })
  assert.deepEqual(lireBenevoles(lire(), true, instant).page, page)
  assert.equal(lireBenevoles(lire(), true, instant).brouillonDifferent, false)
})

test('Ordres indépendants, soulignement, validation des clés et masquage d’une seule image', async () => {
  const { stockage, contexte, lire, modifier } = creerBanc()
  await modifier({ action: 'initialiser', version: 0 })
  await deposerImageBenevoles(stockage, { ...contexte, operationId: id(90),
    commande: { sectionId: 'presentation', alt: 'Photo indépendante', visible: true, version: 1,
      source: { mediaType: 'image/webp', base64: webp.toString('base64') } } })
  await modifier({ action: 'publier', version: 2 })
  const page = lireBenevoles(lire(), true, instant).page
  const images = imagesEditoriales(page)
  const { image } = images.find(({ image }) => image.alt === 'Photo indépendante')
  const ordre = images.map(({ cle }) => cle).reverse()
  assert(!pageEditorialeValide({ ...page, ordreImages: [...ordre, ordre[0]] }))
  assert(!pageEditorialeValide({ ...page, ordreImages: [...ordre, 'inconnue:objet'] }))
  assert(!pageEditorialeValide({ ...page, ordreImages: null }))
  page.ordreImages = ordre
  page.sections.reverse()
  assert.deepEqual(imagesEditoriales(page).map(({ cle }) => cle), ordre)
  image.visible = false
  page.sections.find(section => section.id === 'presentation').blocs.push({ type: 'p', fragments: [{ texte: 'Mention', souligne: true }] })
  await modifier({ action: 'enregistrer', version: 3, page })
  assert(fichierBenevoles(lire(), image.reference, false, instant))
  await modifier({ action: 'publier', version: 4 })
  assert.equal(fichierBenevoles(lire(), image.reference, false, instant), null)
  assert(fichierBenevoles(lire(), image.reference, true, instant))
  assert.equal(imagesEditoriales(lireBenevoles(lire(), false, instant).page).length, images.length - 1)
})

test('supprimer ou restaurer la présentation conserve les images et leur ordre indépendant', async () => {
  const { lire, modifier } = creerBanc()
  await modifier({ action: 'initialiser', version: 0 })
  const avant = lireBenevoles(lire(), true, instant)
  const images = imagesEditoriales(avant.page).map(({ cle, image }) => ({ cle, image }))
  await modifier({ action: 'supprimer', version: avant.version, section: 'presentation' })
  const efface = lireBenevoles(lire(), true, instant)
  assert.deepEqual(imagesEditoriales(efface.page).map(({ cle, image }) => ({ cle, image })), images)
  assert.equal(efface.page.sections.find(s => s.id === 'presentation').blocs.length, 0)
  await modifier({ action: 'publier', version: efface.version })
  const publicSansTexte = lireBenevoles(lire(), false, instant).page
  assert.deepEqual(imagesEditoriales(publicSansTexte).map(({ cle, image }) => ({ cle, image })), images)
  const archive = efface.archives.find(archive => archive.corbeille)
  await modifier({ action: 'restaurer', version: efface.version + 1, archive: archive.id })
  const restaure = lireBenevoles(lire(), true, instant).page
  const section = restaure.sections.find(s => s.id === 'presentation')
  assert.equal(section.visible, false)
  assert.equal(section.imagesVisibles, true)
  assert(section.blocs.length)
  await modifier({ action: 'publier', version: efface.version + 2 })
  const publiee = lireBenevoles(lire(), false, instant).page
  assert.deepEqual(imagesEditoriales(publiee).map(({ cle, image }) => ({ cle, image })), images)
  assert.equal(publiee.sections.find(s => s.id === 'presentation').blocs.length, 0)
})

test('Les deux images historiques Bénévoles sont mesurées hors catalogue', async () => {
  const fichiers = await Promise.all(['benevoles.webp','benevoles2.webp'].map(nom =>
    readFile(new URL('../../src/assets/' + nom, import.meta.url))))
  const { stockage } = creerBanc()
  const mesure = await lireIndicateursStockage(stockage, { maintenant: instant, autoriser: async () => true,
    autoriserMaintenance: async () => true, rapportMaintenance: true })
  assert.equal(mesure.octetsImagesBenevolesHistoriques, fichiers.reduce((total, f) => total + f.length, 0))
  assert.equal(mesure.repartitionMaintenance.imagesBenevoles, 0)
  assert.equal(mesure.octetsConnusUniques, 0)
})
