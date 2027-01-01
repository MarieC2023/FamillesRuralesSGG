import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerRouteMesurePdfPreview } from '../../scripts/documents/route-mesure-pdf-preview.mjs'

const origine = 'https://fixture-mesures.vercel.app'
const sha = 'a'.repeat(40)
const env = { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_SHA: sha, VERCEL_REGION: 'fra1' }
const requete = (alias = origine, path = '/api/mesurer-pdf/distinct', options = {}) => new Request(alias + path, {
  method: 'POST', headers: { origin: origine, 'sec-fetch-site': 'same-origin' }, ...options
})
const config = { origine, sha, ouverture: 5, fermeture: 20, dossier: 'fixture', environnement: env, horloge: () => 10 }

test('la mesure PDF exclut les autres cibles, fichiers et fenêtres avant de lancer un outil', async () => {
  let appels = 0
  const verifierArtefact = async () => { appels++ }
  const traiter = creerRouteMesurePdfPreview({ ...config, verifierArtefact })
  for (const demande of [requete('https://deploiement-unique.vercel.app'), requete(origine, '/api/mesurer-pdf/autre'),
    requete(origine, '/api/mesurer-pdf/volume?source=externe'), requete(origine, undefined, { method: 'GET' }),
    requete(origine, undefined, { headers: { origin: 'https://externe.invalid' } }),
    requete(origine, undefined, { body: 'contenu' })]) {
    assert([403, 404, 405].includes((await traiter(demande)).status))
  }
  const horsFenetre = creerRouteMesurePdfPreview({ ...config, verifierArtefact, horloge: () => 20 })
  assert.equal((await horsFenetre(requete())).status, 404)
  const autreSha = creerRouteMesurePdfPreview({ ...config, verifierArtefact, environnement: { ...env, VERCEL_GIT_COMMIT_SHA: 'b'.repeat(40) } })
  assert.equal((await autreSha(requete())).status, 404)
  assert.equal(appels, 0)
})

test('la mesure PDF vérifie le paquet, rejette les appels simultanés et exige le pic agrégé', async () => {
  let liberer
  let appels = 0
  const verrou = new Promise(resolve => { liberer = resolve })
  const traiter = creerRouteMesurePdfPreview({ ...config, verifierArtefact: async () => { await verrou },
    async mesurer({ fichier }) {
      assert.equal(fichier, 'pages-distinctes.pdf')
      appels++
      return { picCgroupOctets: appels === 1 ? 93_000_000 : null }
    } })
  const enCours = traiter(requete())
  assert.equal((await traiter(requete())).status, 409)
  liberer()
  assert.equal((await enCours).status, 200)
  assert.equal((await traiter(requete())).status, 503)
  assert.equal(appels, 2)
  const mauvaisArtefact = creerRouteMesurePdfPreview({ ...config, verifierArtefact: async () => { throw new Error('paquet') },
    mesurer: () => assert.fail('Lancement interdit') })
  assert.equal((await mauvaisArtefact(requete())).status, 503)
})
