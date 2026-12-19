import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { projection } from '../../server/documents/montage.js'
import { titreImport, titreComposition } from '../../shared/titre-import.js'
import { configurationEditeur } from '../../src/admin/documents/configurationEditeur.js'
import { actionsEditeur } from '../../src/admin/documents/actionsEditeur.js'
import { publicationsEspace } from '../../src/admin/documents/publicationsEspace.js'
import { correspondAuStatut, filtresDocuments, formulerDelaiCorbeille } from '../../src/admin/documents/etatDocuments.js'
import { password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'

const avant = '2026-12-10T12:00:00Z'
const debut = '2026-12-10T13:00:00Z'
const fin = '2026-12-12T13:00:00Z'
const identifiant = 'test_compte'

test('la proposition de titre conserve les accents et retire uniquement la dernière extension', () => {
  assert.equal(titreImport('Allergènes. semaine du 14.pdf'), 'Allergènes. semaine du 14')
  assert.equal(titreImport('Planning été'), 'Planning été')
  assert.equal(titreImport('.source'), '.source')
  const fichiers = [{ id: 'a', nom: 'Coupon.docx' }, { id: 'p', nom: 'Planning février.pdf' }, { id: 'q', nom: 'Page suivante.png' }]
  assert.equal(titreComposition(fichiers, [{ fichier: 'q' }, { fichier: 'p' }]), 'Planning février')
  assert.equal(titreComposition(fichiers, [{ fichier: 'p', retiree: true }, { fichier: 'q' }]), 'Page suivante')
})

test('une publication a un seul statut à chaque échéance, avec une préparation distincte signalée à part', () => {
  const draft = { title: 'Version suivante', fileId: randomUUID(), altText: null }
  const doc = { category: 'restauration.fermetures', slot: null, version: 1, draft,
    current: null, next: { ...draft, startAt: debut, endAt: fin }, withdrawnAt: null, trash: null }
  const statut = (instant, etat = doc) => {
    const ligne = projection('fixture', etat, {}, instant)
    assert(filtresDocuments.filter(([cle]) => correspondAuStatut(ligne, cle)).length <= 1)
    return ligne
  }
  assert.equal(statut(avant).statut, 'programme')
  assert.equal(statut(avant).brouillonDistinct, false)
  assert.equal(statut(debut).statut, 'publie')
  assert.equal(statut(fin).statut, 'expire')
  assert.equal(statut(fin).brouillonDistinct, false)
  assert.equal(statut(avant, { ...doc, next: null }).statut, 'brouillonDistinct')
  const deuxVersions = { ...doc, current: { ...doc.next, title: 'Version actuelle', startAt: avant, endAt: null } }
  assert.equal(statut(avant, deuxVersions).titrePublie, 'Version actuelle')
  const preparation = statut(debut, { ...doc, draft: { ...draft, title: 'Autre préparation' } })
  assert.equal(preparation.statut, 'publie')
  assert.equal(preparation.brouillonDistinct, true)
  assert.equal(statut(debut, { ...doc, trash: { trashedAt: debut } }).statut, null)
  assert.equal(statut(fin, { ...doc, next: null, current: doc.next, withdrawnAt: fin }).statut, 'brouillonDistinct')
})

async function ouvrir(t, role = 'ADMIN') {
  let instant = avant
  const webp = await readFile(new URL('../../src/assets/menu/menu.webp', import.meta.url))
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    role, modeCatalogue: 'v3', pdfHistoriques: true, exigerVisuel: true,
    horloge: () => instant, validateurFichier: () => ({ octets: webp, mediaType: 'image/webp' })
  })
  t.after(() => hote.close())
  let cookie
  const auth = await fetch(origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json' },
    body: JSON.stringify({ username: identifiant, password })
  })
  assert.equal(auth.status, 200)
  cookie = auth.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
  const appeler = (chemin, options = {}) => fetch(origine + chemin, {
    ...options, headers: { cookie, origin: origine, ...options.headers }
  })
  const post = (chemin, objet) => appeler(chemin, { method: 'POST', body: JSON.stringify(objet),
    headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID() } })
  const api = '/api/admin/documents'
  async function creer(category, rubrique, nomOriginal) {
    const documentId = randomUUID()
    const cree = await post(api, { category, rubrique, documentId, slot: null, title: 'Publication synthétique' })
    assert.equal(cree.status, 201)
    const depot = await appeler(api + '/' + documentId + '/fichier', { method: 'POST', body: webp,
      headers: { 'idempotency-key': randomUUID(), 'x-document-version': '1', 'x-document-file-id': randomUUID(),
        ...(nomOriginal && { 'x-document-nom-original': encodeURIComponent(nomOriginal) }) } })
    assert.equal(depot.status, 200)
    return { documentId, version: (await depot.json()).version }
  }
  return { post, appeler, creer, api, date: valeur => { instant = valeur }, releverCatalogue }
}

test('programmation, annulation et activation de fermeture persistent dans les notifications locales', async t => {
  const { post, appeler, creer, api, date, releverCatalogue } = await ouvrir(t)
  const document = await creer('restauration.fermetures')
  const action = (action, commande = {}) => post(api + '/actions', { ...document, ...commande, action })
  const chemin = '/api/admin/notifications'
  const alertes = async () => (await (await appeler(chemin)).json()).filter(ev => ev.documentId === document.documentId)
  assert.equal((await action('publier', { startAt: debut, endAt: fin })).status, 200)
  const annulation = await action('annuler_programmation', { version: document.version + 1 })
  assert.equal(annulation.status, 200)
  const ligne = await (await appeler(api + '/' + document.documentId)).json()
  assert.equal(ligne.statut, 'brouillonDistinct')
  assert.equal((await action('publier', { version: ligne.version, startAt: debut, endAt: fin })).status, 200)
  assert.equal((await alertes()).filter(ev => ev.type === 'publication').length, 0)
  date(debut)
  const premiere = (await alertes()).find(ev => ev.type === 'publication')
  assert(premiere && !premiere.lue)
  assert.equal((await alertes()).filter(ev => ev.type === 'publication').length, 1)
  assert.equal((await post(chemin, { ids: [premiere.id] })).status, 200)
  assert.equal((await alertes()).find(ev => ev.id === premiere.id).lue, true)
  assert(releverCatalogue().notificationsMetier.lectures.some(lue => lue.id === premiere.id))
  assert((await (await appeler('/api/documents?categorie=restauration.fermetures')).json()).some(doc => doc.id === document.documentId))
  date(fin)
  assert((await alertes()).some(ev => ev.type === 'expiration'))
  assert(!(await (await appeler('/api/documents?categorie=restauration.fermetures')).json()).some(doc => doc.id === document.documentId))
})

test('un espace de loisirs vide reste invisible, son document suit l’ordre et la visibilité définis', async t => {
  const { post, appeler, creer, api } = await ouvrir(t)
  const lire = async () => (await appeler('/api/admin/rubriques')).json()
  const voir = async () => (await (await appeler('/api/documents?emplacement=loisirs')).json()).rubriques
  const creerEspace = async (id, titre, rang) => post('/api/admin/rubriques', {
    action: 'enregistrer_rubrique', id, revision: (await lire()).revision,
    rubrique: { titre, rang, visible: true, debut: null, fin: null }
  })
  const id = randomUUID()
  const voisin = randomUUID()
  assert.equal((await creerEspace(id, 'Première rubrique', 0)).status, 200)
  assert.equal((await creerEspace(voisin, 'Seconde rubrique', 1)).status, 200)
  assert.deepEqual(await voir(), [])
  const sansDestination = await creer('loisirs.ponctuel')
  const publier = document => post(api + '/actions', { ...document, action: 'publier' })
  assert.equal((await publier(sansDestination)).status, 422)
  for (const rubrique of [id, voisin]) assert.equal((await publier(await creer('loisirs.ponctuel', rubrique))).status, 200)
  assert.deepEqual((await voir()).map(r => r.id), [id, voisin])
  assert.equal((await post('/api/admin/rubriques', {
    action: 'deplacer_rubrique', id: voisin, voisin: id, revision: (await lire()).revision
  })).status, 200)
  assert.deepEqual((await voir()).map(r => r.id), [voisin, id])
  for (const visible of [false, true]) {
    const donnees = await lire()
    assert.equal((await post('/api/admin/rubriques', {
      action: 'enregistrer_rubrique', id, revision: donnees.revision,
      rubrique: { ...donnees.rubriques[id], titre: 'Rubrique renommée', visible }
    })).status, 200)
    assert.equal((await voir()).some(r => r.id === id && r.titre === 'Rubrique renommée'), visible)
  }
})

test('une nouvelle programmation remplace la précédente et le nom original reste privé', async t => {
  const { post, appeler, creer, api, date } = await ouvrir(t)
  const nom = 'Fermeture d’été.webp'
  const document = await creer('restauration.fermetures', undefined, nom)
  const publier = (version, options) => post(api + '/actions', { ...document, version, action:'publier', ...options })
  assert.equal((await (await appeler(api + '/' + document.documentId)).json()).nomOriginal, nom)
  assert.equal((await publier(2, { startAt:debut })).status, 200)
  assert.equal((await publier(3, { startAt:fin })).status, 409)
  assert.equal((await publier(3, { startAt:fin, remplacerProgrammation:true })).status, 200)
  const lire = async () => (await (await appeler('/api/documents?categorie=restauration.fermetures')).json())
    .find(doc => doc.id === document.documentId)
  date(debut)
  assert.equal(await lire(), undefined)
  date(fin)
  const publicDoc = await lire()
  assert(publicDoc && !Object.hasOwn(publicDoc, 'nomOriginal'))
})

test('la restauration utilise le dépôt simple et la composition reste disponible pour les vacances et les camps', () => {
  for (const [categorie, objet] of [
    ['restauration.menus', 'le menu'],
    ['restauration.allergenes', 'le tableau des allergènes'],
    ['restauration.fermetures', 'le document de fermeture']
  ]) assert.deepEqual(configurationEditeur(categorie), { objet, composition: false })
  for (const categorie of ['loisirs.vacances', 'loisirs.camps']) assert.equal(configurationEditeur(categorie).composition, true)
})

test('la barre propose une seule action principale, calculée selon l’état et les droits', () => {
  const base = { peutModifier: true, peutPublier: true, fichierDisponible: true,
    debut, programmer: false, saisieModifiee: false, periodeModifiee: false }
  const lire = (document, options = {}) => actionsEditeur({ ...base, document, ...options })
  assert.equal(lire({}).principale.libelle, 'Publier maintenant')
  assert.equal(lire({ id: 1 }).principale.desactive, false)
  const enLigne = lire({ id: 1, publie: true })
  assert.equal(enLigne.principale.libelle, 'Publier les modifications')
  assert.equal(enLigne.principale.desactive, true)
  assert.equal(lire({ id: 1, publie: true }, { programmer: true, periodeModifiee: true }).principale.libelle, 'Programmer la nouvelle version')
  const programme = lire({ id: 1, programme: true })
  assert.equal(programme.principale.libelle, 'Enregistrer les modifications')
  assert.equal(programme.principale.desactive, true)
  assert(!programme.actions.some(action => action.id === 'retirer'))
  assert.equal(lire({ id: 1, expire: true }).principale.libelle, 'Republier')
  assert(lire({ id: 1 }, { saisieModifiee: true }).actions.some(action => action.id === 'brouillon'))
  assert.deepEqual(lire({ id: 1, programme: true, publie: true }, {
    peutPublier: false, peutModifier: false
  }), { actions: [], enregistrerNouveau: false, peutPrevisualiser: false, principale: null })
})

test('le suivi compte les programmations et brouillons et écarte les données historiques', () => {
  const une = { id: 'a', programme: true, dateDebutProgramme: debut, brouillonDiffereDuProgramme: true,
    anciennesVersions: Array.from({ length: 11 }, (_, i) => ({ id: String(i), remplaceeLe: new Date(Date.parse(avant) + i * 60_000).toISOString() })) }
  const deux = { id: 'b', programme: true, dateDebutProgramme: fin }
  const expire = { id: 'c', expire: true, brouillonDistinct: true, publicationExpiree: { title: 'Expiré', endAt: avant, vue: 'current' } }
  const suivi = publicationsEspace([deux, expire, une, une])
  assert.deepEqual(suivi.programmes, [une, deux])
  assert.deepEqual(suivi.brouillons, [expire, une])
  assert.deepEqual(Object.keys(suivi), ['programmes', 'brouillons'])
})

test('annuler et retirer ciblent deux versions distinctes et les archives restent privées', async t => {
  const fixture = await ouvrir(t)
  const { post, appeler, creer, api, date } = fixture
  const document = await creer('restauration.fermetures', undefined, 'Version initiale.webp')
  const act = (action, version, options = {}) => post(api + '/actions', { ...document, action, version, ...options })
  const lire = async () => (await appeler(api + '/' + document.documentId)).json()
  const voir = () => appeler('/api/documents/' + document.documentId)
  assert.equal((await act('publier', 2)).status, 200)
  const courant = await lire()
  assert.equal((await act('publier', 3, { startAt: debut })).status, 200)
  const programme = await lire()
  assert.equal(programme.nomOriginalPublie, 'Version initiale.webp')
  assert.equal(programme.nomOriginalProgramme, 'Version initiale.webp')
  assert.equal((await act('annuler_programmation', 4)).status, 200)
  assert.equal((await voir()).status, 200)
  assert.equal((await act('publier', 5, { startAt: debut })).status, 200)
  assert.equal((await act('retirer', 6, { debutPublication: courant.debutPublication })).status, 200)
  assert.equal((await voir()).status, 404)
  const retire = await lire()
  assert.equal(retire.programme, true)
  assert.equal(retire.publie, false)
  assert(!Object.hasOwn(retire, 'anciennesVersions'))
  assert.equal(retire.versionPrecedente, null)
  const documents = await (await appeler(api)).json()
  const element = documents.find(doc => doc.id === document.documentId && doc.trashedAt)
  assert.equal(element.recuperable, true)
  const archive = element.versionCorbeille
  const chemin = api + '/' + document.documentId + '/previsualisation?version=7&vue=archive&archive='
  assert.equal((await appeler(chemin + archive)).status, 403)
  assert.equal((await appeler(chemin + archive + '&fichier=1')).status, 403)
  assert.equal((await appeler(api + '/maintenance/archives')).status, 403)
  assert.equal((await act('mettre_corbeille', 7)).status, 409)
  const anonyme = await appeler(chemin + archive, { headers: { cookie: '' } })
  assert.equal(anonyme.status, 403)
  date(debut)
  assert.equal((await voir()).status, 200)
  assert.equal((await act('retirer', 7, { debutPublication: courant.debutPublication })).status, 409)
  assert.equal((await voir()).status, 200)
})

test('la restauration ne peut pas créer d’espace public de loisirs', async t => {
  const { appeler, post, api, releverCatalogue } = await ouvrir(t, 'MANAGER')
  assert.equal((await appeler('/api/admin/rubriques')).status, 403)
  const [documentId, document] = Object.entries(releverCatalogue().documents).find(([, doc]) => doc.category === 'administratif')
  const apercu = api + '/' + documentId + '/previsualisation?version=' + document.version + '&vue=current'
  assert.equal((await appeler(apercu)).status, 404)
  assert.equal((await post(api + '/actions', { action: 'annuler_programmation', documentId, version: document.version })).status, 404)
})

test('la corbeille distingue un jour exact, une échéance plus courte et plusieurs jours', () => {
  const ligne = maintenant => projection('fixture', { category: 'administratif', draft: null, current: null, next: null,
    trash: { trashedAt: avant }, withdrawnAt: null }, {}, maintenant)
  assert.equal(formulerDelaiCorbeille(ligne(avant)), 'Il reste 7 jours')
  assert.equal(formulerDelaiCorbeille(ligne('2026-12-16T12:00:00Z')), 'Il reste 1 jour')
  assert.match(formulerDelaiCorbeille(ligne('2026-12-16T12:00:01Z')), /moins d’une journée/)
  assert.equal(ligne('2026-12-17T12:00:00Z').recuperable, false)
})

test('une publication immédiate n’émet pas de notification de programmation', async t => {
  const { post, appeler, creer, api } = await ouvrir(t)
  const document = await creer('restauration.fermetures')
  assert.equal((await post(api + '/actions', { ...document, action: 'publier' })).status, 200)
  const alertes = await (await appeler('/api/admin/notifications')).json()
  const types = alertes.filter(ev => ev.documentId === document.documentId).map(ev => ev.type)
  assert(types.includes('publication'))
  assert(!types.includes('programmation'))
})
