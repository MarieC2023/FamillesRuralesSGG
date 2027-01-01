import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { id } from '../documents/fixtures.mjs'
import { lancerCandidatPostgresLocal, configCandidat } from './candidat-postgres-local.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'
import { inscriptionsLoisirs, standardsLoisirs } from '../../shared/espaces-loisirs.js'

const documents = '/api/admin/documents'
const rubriques = '/api/admin/rubriques'
const notifications = '/api/admin/notifications'
const auth = '/api/auth'
const futur = '2027-01-05T13:00:00.000Z'
const maintenant = '2027-01-05T12:00:00.000Z'
const empreinte = octets => createHash('sha256').update(octets).digest('hex')

test('bascule sur le backend de secours c4cc8a2 puis reprise des écritures sans revenir aux données anciennes', async t => {
  const portDb = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(portDb) && portDb > 1024 && portDb !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  const racine = process.env.FR_SOURCE_SECOURS_BACKEND
  assert(racine)
  const charger = chemin => import(pathToFileURL(join(racine, chemin)))
  const { monterDocuments } = await charger('server/documents/montage.js')
  const { creerPointEntreeAuth } = await charger('server/auth/http.js')

  const audit = ouvrirPoolPostgresLocal('postgres')
  t.after(() => audit.end())
  assert.equal((await audit.query("SELECT to_regnamespace('secours_backend_jetable') IS NOT NULL AS ok")).rows[0].ok, true)
  const image = await readFile(new URL('../../src/assets/menu/allergenes.webp', import.meta.url))
  const qualifier = Object.assign(async octets => ({ type: 'image/webp', nombrePages: null,
    sha256: empreinte(octets), derives: [{ numero: 1, octets }] }), { profilRendu: 'a'.repeat(64) })
  let instant = maintenant
  const options = { config: configCandidat(), persistant: true, horloge: () => instant, qualifier }
  let serveur
  async function basculer(suite) {
    if (serveur) {
      const precedent = serveur
      serveur = null
      await precedent.fermer()
    }
    serveur = await lancerCandidatPostgresLocal({ ...options, ...suite })
  }
  t.after(async () => { if (serveur) await serveur.fermer() })
  const reponse = (chemin, { cookie, corps, methode, entetes = {} } = {}) => {
    const binaire = Buffer.isBuffer(corps)
    return fetch(serveur.origine + chemin, {
      method: methode ?? (corps === undefined ? 'GET' : 'POST'),
      headers: { origin: serveur.origine, ...(cookie && { cookie }), 'idempotency-key': randomUUID(),
        ...(binaire || corps === undefined ? {} : { 'content-type': 'application/json' }), ...entetes },
      body: binaire || corps === undefined ? corps : JSON.stringify(corps),
    })
  }
  async function session(username) {
    const rep = await reponse(auth + '/sign-in/username', { corps: { username, password } })
    assert.equal(rep.status, 200)
    return rep.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
  }

  await basculer()
  const port = Number(new URL(serveur.origine).port)
  const direction = await session('fixture_direction')
  const restauration = await session('fixture_restauration')
  const espacesHistoriques = { ordre: [...Object.keys(standardsLoisirs), inscriptionsLoisirs], inactifs: [] }
  await audit.query("UPDATE recette_locale.catalogue SET contenu = jsonb_set(jsonb_set(contenu, '{schemaVersion}', '3'::jsonb), '{espacesLoisirs}', $1::jsonb), revision = revision + 1",
    [JSON.stringify(espacesHistoriques)])
  const ecrire = async (chemin, corps, statut = 200, options = {}) => {
    const rep = await reponse(chemin, { cookie: direction, corps, ...options })
    assert.equal(rep.status, statut, await rep.clone().text())
    return rep.json()
  }
  const efface = randomUUID()
  const conserve = randomUUID()
  const masque = randomUUID()
  for (const [cle, titre] of [[efface, 'Atelier retiré'], [conserve, 'Atelier conservé'], [masque, 'Atelier désactivé']]) {
    const { revision } = await ecrire(rubriques)
    await ecrire(rubriques, { action: 'enregistrer_rubrique', id: cle, revision,
      rubrique: { titre, rang: revision, visible: true, debut: null, fin: null } })
  }
  async function deposer(titre, espace, publication) {
    const documentId = randomUUID()
    await ecrire(documents, { title: titre, category: 'loisirs.ponctuel', rubrique: espace, documentId, slot: null }, 201)
    const { version } = await ecrire(documents + '/' + documentId + '/fichier', image, 200, { entetes: {
      'x-document-version': '1', 'x-document-file-id': randomUUID(), 'x-document-nom-original': encodeURIComponent(titre + '.webp')
    } })
    if (publication) await ecrire(documents + '/actions', { action: 'publier', documentId, version, ...publication })
    return documentId
  }

  const publie = await deposer('Publication récente', conserve, {})
  const retire = await deposer('Publication retirée', conserve, {})
  const planifie = await deposer('Publication programmée', conserve, { startAt: futur })
  const brouillon = await deposer('Brouillon récent', conserve)
  const enCorbeille = await deposer('Publication supprimée avec atelier', efface, {})
  const inactif = await deposer('Publication de l’atelier désactivé', masque, {})
  const titreRecent = 'Brouillon édité après déploiement'
  const premier = await serveur.releverCatalogue()
  await ecrire(documents + '/' + brouillon, { title: titreRecent, version: premier.documents[brouillon].version }, 200, { methode: 'PATCH' })
  await ecrire(documents + '/actions', { action: 'retirer', documentId: retire, version: premier.documents[retire].version })
  const etat = await ecrire(rubriques)
  const espaces = etat.espaces.filter(espace => espace.id !== efface && espace.id !== inscriptionsLoisirs).map(({ id: cle, actif, titre, debut, fin }) =>
    ({ id: cle, actif: actif && cle !== masque, ...(Object.hasOwn(standardsLoisirs, cle) ? {} : { titre, debut, fin }) }))
  await ecrire(rubriques, { action: 'configurer_espaces', revision: etat.revision, espaces, suppressions: [efface, inscriptionsLoisirs] })
  const messages = await ecrire(notifications)
  const programme = messages.find(message => message.documentId === planifie && message.type === 'programmation')
  assert(programme)
  await ecrire(notifications, { ids: [programme.id] })
  await ecrire('/api/admin/comptes/' + id(2012), { etat: 'desactive' }, 200, { methode: 'PATCH' })
  const incident = { code: 'echec', detecteeLe: maintenant, resolueLe: null }
  await audit.query("UPDATE recette_locale.catalogue SET contenu = jsonb_set(contenu, '{notificationsMetier,incidentsTechniques}', $1::jsonb), revision = revision + 1",
    [JSON.stringify([incident])])
  const dernier = await serveur.releverCatalogue()
  assert.deepEqual(dernier.notificationsMetier.incidentsTechniques, [incident])

  assert(!dernier.rubriques[efface])
  assert.equal(dernier.rubriques[masque].visible, false)
  assert.equal(dernier.espacesLoisirs.inscriptions, null)
  assert.equal(dernier.documents[brouillon].draft.title, titreRecent)
  assert(dernier.documents[enCorbeille].anciennesVersions.some(archive => archive.corbeilleLe === maintenant))
  assert.equal(dernier.documents[planifie].next.startAt, futur)
  assert.equal(dernier.documents[retire].current, null)
  assert(dernier.documents[retire].anciennesVersions.some(archive => archive.corbeille && archive.remplaceeLe === maintenant))

  async function bilanPersistant() {
    const { rows } = await audit.query("SELECT revision, md5(contenu::text) AS contenu FROM recette_locale.catalogue")
    const fichiers = await audit.query("SELECT chemin, octet_length(contenu) AS octets, encode(sha256(contenu),'hex') AS sha, meta FROM recette_locale.fichier ORDER BY chemin")
    const comptes = await audit.query('SELECT user_id, role, etat FROM app_auth.profil_securite ORDER BY user_id')
    const sessions = await audit.query('SELECT id, "userId" FROM app_auth.session ORDER BY id')
    return { catalogue: rows, fichiers: fichiers.rows, comptes: comptes.rows, sessions: sessions.rows }
  }
  const bilan = await bilanPersistant()
  for (const fichier of Object.values(dernier.files)) {
    assert.equal(bilan.fichiers.find(objet => objet.chemin === fichier.pathname)?.sha, fichier.sha256)
  }

  await basculer({ port, secours: { monterDocuments, creerPointEntreeAuth } })
  const projection = await ecrire(rubriques)
  assert(!projection.espaces.some(espace => espace.id === efface || espace.id === inscriptionsLoisirs))
  assert.equal(projection.espaces.find(espace => espace.id === masque)?.actif, false)
  const courant = await reponse('/api/documents/' + publie)
  assert.equal(courant.status, 200)
  assert.equal(empreinte(Buffer.from(await courant.arrayBuffer())), empreinte(image))
  for (const documentId of [retire, planifie, brouillon, enCorbeille, inactif]) {
    assert.equal((await reponse('/api/documents/' + documentId)).status, 404, documentId)
  }
  assert.equal((await ecrire(documents + '/' + brouillon)).title, titreRecent)
  assert.equal((await ecrire(notifications)).find(message => message.id === programme.id)?.lue, true)
  assert.deepEqual((await (await reponse(auth + '/get-session', { cookie: restauration })).json()).session, null)
  assert.equal((await (await reponse(auth + '/get-session', { cookie: direction })).json()).session.role, 'ADMIN')
  for (const chemin of [documents + '/actions', rubriques, notifications, '/api/documents/retour-depot-direct', auth + '/sign-in/username']) {
    assert.equal((await reponse(chemin, { cookie: direction, corps: {} })).status, 503, chemin)
  }
  assert.equal((await reponse('/api/maintenance/quotidienne')).status, 404)
  assert.deepEqual(await bilanPersistant(), bilan)
  assert.deepEqual(await serveur.releverCatalogue(), dernier)

  instant = futur
  assert.equal((await reponse('/api/documents/' + planifie)).status, 200)
  assert.equal((await reponse('/api/documents/' + retire)).status, 404)
  assert.deepEqual(await bilanPersistant(), bilan)

  await basculer({ port })
  const restant = await ecrire(documents + '/' + brouillon)
  assert.equal(restant.title, titreRecent)
  await ecrire(documents + '/' + brouillon, { title: 'Brouillon après reprise', version: restant.version }, 200, { methode: 'PATCH' })
  assert.equal((await ecrire(documents + '/' + brouillon)).title, 'Brouillon après reprise')
  assert.equal((await reponse('/api/documents/' + retire)).status, 404)
})
