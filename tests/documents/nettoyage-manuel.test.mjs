import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apercuNettoyageManuel, nettoyerManuellement } from '../../server/documents/nettoyage-manuel.js'
import { creerRoutesMaintenance } from '../../server/documents/maintenance-http.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { acteur, documentaire, id, portMemoire } from './fixtures.mjs'

const instant = '2026-12-29T12:00:00Z'

function fixture() {
  const catalogue = documentaire({ nombre: 4 })
  catalogue.schemaVersion = 3
  catalogue.documents[id(2)].trash = { trashedAt: '2026-12-18T12:00:00Z' }
  catalogue.documents[id(3)].trash = { trashedAt: '2026-12-28T12:00:00Z', purgeAnticipee: true }
  catalogue.documents[id(4)].current.startAt = '2026-11-02T12:00:00Z'
  catalogue.documents[id(4)].current.endAt = '2026-11-03T12:00:00Z'
  catalogue.documentEvents.push({ id: id(90), at: '2026-08-03T12:00:00Z',
    documentId: id(1), category: catalogue.documents[id(1)].category, actor: acteur, action: 'publier' })
  const orphelin = { pathname: cheminFichier(id(95), id(96)), etag: '"orphelin"', sizeBytes: 120,
    createdAt: '2026-12-20T12:00:00Z' }
  const port = portMemoire(catalogue, [...Object.values(catalogue.files), orphelin])
  return { port: { ...port, modeCatalogue: 'v3' }, orphelin }
}

test('la simulation reste en lecture seule et la confirmation retire seulement les objets éligibles du lot', async () => {
  const { port, orphelin } = fixture()
  const precedent = port.lireEtat()
  const apercu = await apercuNettoyageManuel(port, null, instant)
  assert.deepEqual(port.lireEtat(), precedent)
  assert.equal(apercu.nb, 2)
  assert.equal(apercu.octets, precedent.files[id(102)].sizeBytes + orphelin.sizeBytes)
  assert.equal(apercu.corbeille.length, 1)
  assert.equal(apercu.journalDocuments, 1)
  assert.equal(apercu.corbeillesEchues, 1)
  const options = { ...apercu, maintenant: instant }
  await assert.rejects(() => nettoyerManuellement(port, null, { ...options, autoriser: () => false }), /NETTOYAGE_NON_AUTORISE/)
  await assert.rejects(() => nettoyerManuellement(port, null, {
    ...options, maintenant: '2026-12-29T12:06:00Z', autoriser: () => true
  }), /PLAN_NETTOYAGE_MODIFIE/)
  assert.deepEqual(port.lireEtat(), precedent)
  const resultat = await nettoyerManuellement(port, null, { ...options, autoriser: () => true })
  assert.equal(resultat.supprimes, 2)
  const apres = port.lireEtat()
  assert(apres.files[id(101)])
  assert(!apres.files[id(102)])
  assert(apres.files[id(103)])
  assert(apres.files[id(104)])
  assert.equal(apres.documents[id(4)].trash.trashedAt, instant)
  assert(!apres.documentEvents.some(event => event.id === id(90)))
  await assert.rejects(() => nettoyerManuellement(port, null, { ...options, autoriser: () => true }), /PLAN_NETTOYAGE_MODIFIE/)
})

test('la route exige Admin+, même origine, une preuve fraîche, une confirmation et un profil ouvert', async () => {
  const { port } = fixture()
  const origine = 'https://administration.fixture.invalid'
  const chemin = '/api/admin/documents/maintenance/nettoyage'
  let role = 'ADMIN'
  let fraiche = false
  let lectures = 0
  const routes = options => creerRoutesMaintenance({ origine, horloge: () => instant,
    lireContexte: () => ({ autoriserMaintenance: (protection = {}) => role === 'SUPER_ADMIN' && (!protection.fraiche || fraiche) }),
    ouvrirStockage: () => { lectures++; return port },
    lireObjet: request => request.json(), json: (code, corps) => Response.json(corps, { status: code }),
    erreur: (code, erreur) => Response.json({ erreur }, { status: code }),
    ports: { nettoyageManuel: true }, ...options
  })
  const requete = (route, methode, corps, hote = origine) => route(new Request(origine + chemin, {
    method: methode, headers: { origin: hote }, ...(corps && { body: JSON.stringify(corps) })
  }), new URL(origine + chemin))
  const route = routes()
  assert.equal((await requete(route, 'GET')).status, 403)
  assert.equal(lectures, 0)
  role = 'SUPER_ADMIN'
  const apercu = await (await requete(route, 'GET')).json()
  const corps = { confirmer: true, instant, revision: apercu.revision }
  assert.equal((await requete(route, 'POST', corps, 'https://autre.invalid')).status, 403)
  assert.equal((await (await requete(route, 'POST', corps)).json()).erreur, 'PREUVE_COMPTE_ANCIENNE')
  fraiche = true
  assert.equal((await requete(route, 'POST', { ...corps, confirmer: false })).status, 400)
  const lectureSeule = routes({ lectureSeule: true })
  assert.equal((await (await requete(lectureSeule, 'GET')).json()).executable, false)
  assert.equal((await requete(lectureSeule, 'POST', corps)).status, 503)
  const preview = routes({ ports: { apercuNettoyage: true } })
  assert.equal((await (await requete(preview, 'GET')).json()).executable, false)
  assert.equal((await requete(preview, 'POST', corps)).status, 503)
  assert.equal((await requete(route, 'POST', corps)).status, 200)
})


test('deux confirmations du même aperçu ne déclenchent qu’un seul lot de suppressions', async () => {
  const { port } = fixture()
  const apercu = await apercuNettoyageManuel(port, null, instant)
  const lancer = () => nettoyerManuellement(port, null, { ...apercu, maintenant: instant, autoriser: () => true })
  const bilans = await Promise.allSettled([lancer(), lancer()])
  assert.equal(bilans.filter(bilan => bilan.status === 'fulfilled').length, 1)
  assert.equal(port.traces.filter(trace => trace === 'suppression-conditionnelle').length, 2)
})
