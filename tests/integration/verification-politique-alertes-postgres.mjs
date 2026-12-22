import assert from 'node:assert/strict'
import { test } from 'node:test'
import { traiterRemiseTechnique, planifierIncidentTechnique } from '../../server/documents/traitement-alertes.js'
import { lirePolitiqueAlertes, lireCommandeAlertes, modifierPolitiqueAlertes } from '../../server/documents/politique-alertes.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('file 011 sur PostgreSQL jetable : rejet, reprise, quotas et arrêt partagé', async t => {
  const administration = ouvrirPoolPostgresLocal('fr_recette_service')
  const a = ouvrirPoolPostgresLocal('fr_recette_alertes')
  const b = ouvrirPoolPostgresLocal('fr_recette_alertes')
  const banc = ouvrirPoolPostgresLocal('postgres')
  t.after(() => Promise.all([a.end(), b.end(), banc.end(), administration.end()]))
  const acteur = { id: '00000000-0000-4000-8000-000000000075' }
  const instant = (heure, jour = '21', mois = '12') => `2026-${mois}-${jour}T${heure}:00Z`
  const initial = instant('08:00')
  const lire = maintenant => lirePolitiqueAlertes(administration, maintenant)
  const configurer = (revision, suspendu, maintenant, limites = {}) =>
    modifierPolitiqueAlertes(administration, { revision, suspendu, ...limites }, acteur, maintenant)
  const planifier = (incident, maintenant) => planifierIncidentTechnique(a, {
    code: 'conversion_echec', niveau: 'avertissement', incident, destinataire: 'fixture_alertes', maintenant })
  const appels = []
  let resultat = 'rejet_definitif', consultation = 'absent'
  const transport = {
    consulter: async id => { appels.push(['consulter', id]); return consultation },
    envoyer: async ({ id }, { signal }) => {
      assert(!signal.aborted)
      appels.push(['envoi', id])
      return resultat
    }
  }
  const traiter = (maintenant, port = a) => traiterRemiseTechnique(port, transport, { maintenant })

  const defaut = await lire(initial)
  assert.deepEqual([defaut.suspendu, defaut.jour, defaut.mois, defaut.essais, defaut.fournisseur], [true, 10, 100, 3, null])
  assert.equal(lireCommandeAlertes({ revision: 0, suspendu: false, jour: 10, mois: 100, essais: 4 }), null)
  assert.equal(await configurer(0, false, initial, { jour: 10, mois: 100, essais: 3 }), false)
  assert.equal(await traiter(initial), 'suspendu')
  await banc.query(`UPDATE app_alertes.politique SET fournisseur_jour=9, fournisseur_mois=20,
    fournisseur_essais=3, atteste_jusqua='2027-01-02T00:00:00Z' WHERE singleton`)
  assert.equal(await configurer(0, false, initial, { jour: 10, mois: 20, essais: 3 }), false)
  assert.equal(await configurer(0, false, initial, { jour: 9, mois: 20, essais: 3 }), true)
  assert.equal(await planifier('rejet-fixture', initial), 1)
  assert.equal(await planifier('rejet-fixture', instant('08:00','22')), 0)
  assert.deepEqual((await Promise.all([traiter(initial), traiter(initial, b)])).sort(), ['rejet_definitif','vide'])
  assert.equal(await traiter(instant('09:00')), 'vide')
  assert.equal(appels.length, 1)

  assert.equal(await planifier('temporaire-fixture', instant('09:00')), 1)
  resultat = 'temporaire'
  assert.equal(await traiter(instant('09:00')), 'temporaire')
  assert.equal(await traiter(instant('09:14')), 'vide')
  assert.equal(await traiter(instant('09:15')), 'temporaire')
  assert.equal(await traiter(instant('09:44')), 'vide')
  assert.equal(await traiter(instant('09:45')), 'temporaire')
  assert.equal(await traiter(instant('12:00')), 'vide')
  assert.equal(appels.length, 4)

  assert.equal(await planifier('incertain-fixture', instant('10:00')), 1)
  resultat = 'transport_incertain'
  assert.equal(await traiter(instant('10:00')), 'transport_incertain')
  consultation = 'transport_incertain'
  assert.equal(await traiter(instant('10:15')), 'transport_incertain')
  assert.equal(appels.at(-1)[0], 'consulter')
  consultation = 'remis'
  assert.equal(await traiter(instant('10:30')), 'remis')
  assert.equal(appels.filter(([type]) => type === 'envoi').length, 5)

  assert.equal(await configurer(1, false, instant('10:31'), { jour: 5, mois: 6, essais: 3 }), true)
  assert.equal(await planifier('quota-fixture', instant('10:40')), 1)
  assert.equal(await traiter(instant('10:40')), 'budget_atteint')
  resultat = 'quota_atteint'
  assert.equal(await traiter(instant('08:00','22')), 'quota_atteint')
  assert.equal(await planifier('plafond-mensuel-fixture', instant('08:01','22')), 1)
  assert.equal(await traiter(instant('09:00','22')), 'budget_atteint')
  assert.equal(await configurer(2, false, instant('09:01','22'), { jour: 5, mois: 7, essais: 3 }), true)
  const avantBlocageQuota = appels.length
  assert.equal(await traiter(instant('09:02','22')), 'quota_atteint')
  assert.equal(appels.length, avantBlocageQuota)
  assert.equal(await configurer(0, true, instant('10:00','22')), true)
  const suspendu = await lire(instant('10:00','22'))
  assert.equal(suspendu.suspendu, true)
  assert(suspendu.historique.tentatives.some(item => item.statut === 'quota_atteint'))
  assert.equal(await traiter(instant('11:00','22')), 'suspendu')
  assert.equal(await configurer(suspendu.revision, false, instant('12:00','22'), { jour: 9, mois: 20, essais: 3 }), true)
  assert.equal(await traiter(instant('08:00','23')), 'vide')
  assert.equal(await planifier('nouvel-incident-fixture', instant('08:00','23')), 1)
  assert.equal(await planifier('incident-suivant-fixture', instant('08:00','23')), 1)
  resultat = 'remis'
  assert.deepEqual((await Promise.all([traiter(instant('08:00','23')), traiter(instant('08:00','23'), b)])).sort(),
    ['cadence','remis'])
  assert.equal(await traiter(instant('08:10','23')), 'remis')
  assert.equal(await planifier('reservee-avant-arret', instant('09:00','23')), 1)
  let aSuspendu = false
  const pendantPlanification = {
    connect: async () => {
      const client = await a.connect()
      return { release: erreur => client.release(erreur), async query(sql, params) {
        const reponse = await client.query(sql, params)
        if (sql === 'COMMIT' && !aSuspendu) {
          aSuspendu = true
          assert.equal(await configurer(0, true, instant('09:00','23')), true)
        }
        return reponse
      } }
    }
  }
  const avantArret = appels.length
  assert.equal(await traiter(instant('09:00','23'), pendantPlanification), 'suspendu')
  assert.equal(appels.length, avantArret)
  assert((await lire(instant('09:01','23'))).historique.tentatives.some(item => item.statut === 'annulee'))
  assert.equal(await traiter('2027-01-02T00:00:00Z'), 'suspendu')
  await assert.rejects(administration.query('SELECT remise_id FROM app_alertes.tentative'), { code: '42501' })
  await assert.rejects(a.query('UPDATE app_alertes.politique SET suspendu=true'), { code: '42501' })
})
