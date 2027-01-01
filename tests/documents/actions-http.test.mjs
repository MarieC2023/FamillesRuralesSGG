import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerPointEntreeActionsDocuments } from '../../server/documents/actions-http.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

const origine = 'https://recette.example.invalid'
const cible = origine + '/api/admin/documents/actions'
const commande = { action: 'publier', documentId: id(1), version: 1, startAt: '2026-12-10T12:00:00Z' }

function requete(body = commande, headers = {}) {
  return new Request(cible, { method: 'POST', headers: {
    origin: origine, 'content-type': 'application/json', 'idempotency-key': id(77), ...headers
  }, body: typeof body === 'string' ? body : JSON.stringify(body) })
}

function fixture(lireContexte) {
  const catalogue = documentaire()
  catalogue.documents[id(1)].draft = { title: 'Menu à publier', altText: null, fileId: id(101) }
  const stockage = portMemoire(catalogue)
  let ouvertures = 0
  const traiter = creerPointEntreeActionsDocuments({
    origine, lireContexte, horloge: () => maintenant,
    ouvrirStockage() { ouvertures++; return stockage }
  })
  return { traiter, stockage, ouvertures: () => ouvertures }
}

test('les actions prennent l’identité côté serveur et refusent les demandes invalides avant le stockage', async () => {
  const f = fixture(async () => null)
  for (const [demande, statut] of [
    [requete(commande, { origin: 'https://autre.example.invalid' }), 403],
    [requete(commande, { 'idempotency-key': 'mauvaise-clé' }), 400],
    [requete({ ...commande, acteur: id(9) }), 400],
    [requete('x'.repeat(4097)), 413],
    [requete(), 403]
  ]) assert.equal((await f.traiter(demande)).status, statut)
  assert.equal(f.ouvertures(), 0)
})

test('la mutation conditionnelle revalide les droits et réconcilie la même demande', async () => {
  let permis = true
  let lectures = 0
  const f = fixture(async () => ({ acteur, autoriser: async ({ categorie }) => {
    assert.equal(categorie, 'restauration.menus')
    return permis && ++lectures !== 2
  } }))
  const refus = await f.traiter(requete())
  assert.equal(refus.status, 404)
  assert.equal(f.stockage.lireEtat().documents[id(1)].version, 1)
  assert(!f.stockage.traces.includes('ecriture-conditionnelle'))
  const premier = await f.traiter(requete())
  assert.equal(premier.status, 200)
  const resultat = await premier.json()
  assert.equal(resultat.version, 2)
  assert.deepEqual(await (await f.traiter(requete())).json(), resultat)
  assert.equal(f.stockage.traces.filter(trace => trace === 'ecriture-conditionnelle').length, 1)
  permis = false
  assert.equal((await f.traiter(requete())).status, 404)
})
