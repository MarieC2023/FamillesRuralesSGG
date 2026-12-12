import assert from 'node:assert/strict'
import { test } from 'node:test'
import { genererCodeSecoursAdminPlus, preparerConnecteurOperateur, reconcilierOperationAdminPlus }
  from '../../scripts/auth/connecteur-operateur.js'

const cible = { environnement: 'recette', idCible: 'branche-synthetique', base: 'neondb',
  hote: 'fixture.eu.neon.tech', roleOperateur: 'operateur_fictif' }

test('le connecteur refuse un pooler avant la preuve opérateur ou la lecture d’identifiants', async () => {
  const ouvrir = preparerConnecteurOperateur({
    cibleApprouvee: { ...cible, hote: 'fixture-pooler.eu.neon.tech' },
    postgres: () => assert.fail('transport utilisé'), verifierIdentite: () => assert.fail('identité consultée'),
    lireIdentifiants: () => assert.fail('identifiants consultés')
  })
  await assert.rejects(ouvrir(), { message: 'CANAL_ADMIN_PLUS_REFUSE' })
})

test('le connecteur exige le canal strict et conserve la connexion réservée pour la transaction', async () => {
  const sql = []
  let protege = true
  const ouvrir = preparerConnecteurOperateur({
    cibleApprouvee: cible, verifierIdentite: async id => id === cible.idCible,
    lireIdentifiants: async () => ({ password: 'mot-de-passe-synthetique' }),
    postgres(opts) {
      assert.equal(opts.host, cible.hote)
      assert.equal(opts.ssl.rejectUnauthorized, true)
      assert.equal(opts.ssl.servername, cible.hote)
      assert.equal(opts.channel_binding, 'require')
      assert.equal(opts.require_auth, 'scram-sha-256')
      return {
        reserve: async () => ({
          unsafe(texte, valeurs) {
            sql.push([texte, valeurs])
            const lignes = texte.includes('log_parameter_max_length') ? [{ protege }] : []
            const resultat = Object.assign(lignes, { count: lignes.length })
            return Object.assign(Promise.resolve(resultat), { simple: async () => resultat })
          },
          release() { sql.push(['release']) }
        }),
        end: async () => { sql.push(['end']) }
      }
    }
  })
  const canal = await ouvrir()
  await canal.client.query('BEGIN')
  await canal.client.query('SELECT $1::text', ['fixture'])
  await canal.fermer()
  assert.match(sql[0][0], /log_parameter_max_length_on_error/)
  assert.deepEqual(sql.slice(1).map(([texte]) => texte), ['BEGIN', 'SELECT $1::text', 'release', 'end'])
  assert.deepEqual(sql[2][1], ['fixture'])
  assert.equal(canal.attestation.authentification, 'SCRAM-SHA-256-PLUS')
  protege = false
  await assert.rejects(ouvrir(), { message: 'CANAL_ADMIN_PLUS_REFUSE' })
  assert.deepEqual(sql.slice(-2).map(([texte]) => texte), ['release', 'end'])
})

test('la réconciliation d’un COMMIT perdu consulte la référence en lecture seule', async () => {
  const appels = []
  const id = '00000000-0000-4000-8000-000000000001'
  const attendu = { operation_id: id, action: 'admin_plus_secouru', resultat: 'succes' }
  const ouvrir = async () => ({
    attestation: { ...cible, tls: 'verify-full', authentification: 'SCRAM-SHA-256-PLUS', identiteOperateurVerifiee: true },
    fermer: async () => appels.push('FERMER'),
    client: { async query(texte, params) {
      appels.push(texte)
      if (texte.startsWith('SELECT current_database')) {
        return { rows: [{ base: cible.base, role: cible.roleOperateur, origine: cible.roleOperateur }] }
      }
      if (texte.includes('FROM app_operateur.issue($1::uuid)')) {
        assert.deepEqual(params, [id])
        return { rows: [attendu] }
      }
      return { rows: [] }
    } }
  })
  assert.deepEqual(await reconcilierOperationAdminPlus(ouvrir, cible, id), attendu)
  assert.equal(appels[0], 'BEGIN READ ONLY')
  assert.deepEqual(appels.slice(-2), ['ROLLBACK', 'FERMER'])
  assert(appels.every(sql => !/INSERT|DELETE|UPDATE/.test(sql)))
  const code = genererCodeSecoursAdminPlus()
  assert.match(code, /^[A-Za-z0-9_-]{43}$/)
})
