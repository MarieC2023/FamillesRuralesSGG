import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { planifierRemisesTechniques, traiterRemiseTechnique } from '../../server/documents/alertes-techniques.js'
import { collecterAlertesDocumentaires, lireAlertesDocumentaires, marquerAlertesLues } from '../../server/documents/alertes.js'
import { ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { acteur, documentaire, id } from '../documents/fixtures.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('file persistante, routage, reprise et réconciliation via un transport uniquement fictif', async t => {
  const premier = ouvrirPoolPostgresLocal('fr_recette_alertes')
  const deuxieme = ouvrirPoolPostgresLocal('fr_recette_alertes')
  const maintenant = '2026-12-01T10:00:00Z'
  const lendemain = '2026-12-02T10:00:00Z'
  let ferme = false
  t.after(async () => {
    await deuxieme.query(`DELETE FROM app_alertes.remise WHERE cree_le IN ($1,$2)
      AND code IN ('purge_echec','conversion_echec') AND destinataire IN ('technique','direction')`,[maintenant,lendemain])
    if (!ferme) await premier.end()
    await deuxieme.end()
  })
  const destinatairesAutorises = [
    { id:'direction', niveaux:['avertissement'] },
    { id:'technique', niveaux:['avertissement','intervention'] }
  ]
  const intervention = { code:'purge_echec', maintenant, destinatairesAutorises }
  const reponses = await Promise.all([planifierRemisesTechniques(premier,intervention),
    planifierRemisesTechniques(deuxieme,intervention)])
  assert.deepEqual(reponses.sort(),[0,1])
  const avertissement = { ...intervention, code:'conversion_echec' }
  assert.equal(await planifierRemisesTechniques(premier,avertissement),2)
  assert.equal(await planifierRemisesTechniques(deuxieme,avertissement),0)
  assert.equal(await planifierRemisesTechniques(deuxieme,{ ...intervention, maintenant:lendemain }),1)
  await assert.rejects(planifierRemisesTechniques(deuxieme,{ ...intervention, destinatairesAutorises:[
    { id:'adresse@association.invalid', niveaux:['intervention'] }
  ] }),{ message:'DESTINATAIRE_TECHNIQUE_INVALIDE' })

  const receptions = new Map()
  let appels = 0
  let panne = true
  const fictif = {
    consulter: async id => receptions.has(id) ? 'remis' : 'absent',
    async envoyer(remise) {
      appels++
      if (panne && remise.code === 'conversion_echec' && remise.destinataire === 'direction') throw Error('Transport fictif en panne')
      receptions.set(remise.id,remise)
      if (panne && remise.code === 'purge_echec') throw Error('Réponse fictive perdue')
      return 'remis'
    }
  }
  const premiersEtats = await Promise.all([traiterRemiseTechnique(premier,fictif,{ maintenant }),
    traiterRemiseTechnique(deuxieme,fictif,{ maintenant }),traiterRemiseTechnique(premier,fictif,{ maintenant })])
  assert.deepEqual(premiersEtats.sort(),['differe','differe','remis'])
  assert.equal(appels,3)
  assert.equal(receptions.size,2)
  assert.equal(await traiterRemiseTechnique(deuxieme,fictif,{ maintenant:'2026-12-01T10:14:59Z' }),'vide')
  await premier.end()
  ferme = true
  panne = false

  const reprise = '2026-12-01T10:15:00Z'
  assert.equal(await traiterRemiseTechnique(deuxieme,fictif,{ maintenant:reprise }),'remis')
  assert.equal(await traiterRemiseTechnique(deuxieme,fictif,{ maintenant:reprise }),'remis')
  assert.equal(await traiterRemiseTechnique(deuxieme,fictif,{ maintenant:reprise }),'vide')
  assert.equal(appels,4)
  assert.equal(receptions.size,3)
  const { rows } = await deuxieme.query(`SELECT code,destinataire,niveau,remis_le,tentative FROM app_alertes.remise
    WHERE cree_le = $1 ORDER BY code,destinataire`,[maintenant])
  assert.deepEqual(rows.map(({ code,destinataire,niveau,tentative })=>[code,destinataire,niveau,tentative]),[
    ['conversion_echec','direction','avertissement',2],
    ['conversion_echec','technique','avertissement',1],
    ['purge_echec','technique','intervention',2]
  ])
  assert(rows.every(ligne=>ligne.remis_le))
  const reponsePerdue = { async query(sql,args) {
    const resultat = await deuxieme.query(sql,args)
    if (sql.includes('tentative = tentative + 1')) throw Error('Confirmation SQL perdue')
    return resultat
  } }
  await assert.rejects(traiterRemiseTechnique(reponsePerdue,fictif,{ maintenant:lendemain }),
    { message:'Confirmation SQL perdue' })
  assert.equal(await traiterRemiseTechnique(deuxieme,fictif,{ maintenant:lendemain }),'vide')
  assert.equal(appels,5)
})

test('les notifications métier persistent dans un double CAS PostgreSQL après réponse perdue', async t => {
  const premier = ouvrirPoolPostgresLocal('postgres')
  const deuxieme = ouvrirPoolPostgresLocal('postgres')
  const table = 'app_alertes.fixture_' + randomUUID().replaceAll('-','')
  let ferme = false
  await premier.query('CREATE TABLE ' + table + ' (revision integer NOT NULL, valeur jsonb NOT NULL)')
  t.after(async () => {
    await deuxieme.query('DROP TABLE ' + table)
    if (!ferme) await premier.end()
    await deuxieme.end()
  })
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const doc = catalogue.documents[id(1)]
  doc.current.altText = 'Menu de recette'
  catalogue.files[doc.current.fileId].mediaType = 'image/webp'
  const publication = '2026-12-10T12:00:00Z'
  doc.next = { ...doc.current, startAt:publication, endAt:'2026-12-20T12:00:00Z' }
  await premier.query('INSERT INTO ' + table + ' VALUES (0,$1::jsonb)',[JSON.stringify(catalogue)])

  function stockage(pool, perdreReponse = false) {
    return {
      modeCatalogue:'v3',
      async lireCatalogue({ origine }) {
        assert.equal(origine,true)
        const { rows:[ligne] } = await pool.query('SELECT revision, valeur FROM ' + table)
        return { catalogue:ligne.valeur, etag:String(ligne.revision) }
      },
      async ecrireCatalogue(copie,{ ifMatch }) {
        const { rowCount } = await pool.query('UPDATE ' + table +
          ' SET revision = revision + 1, valeur = $1::jsonb WHERE revision = $2',[JSON.stringify(copie),ifMatch])
        if (!rowCount) throw new ErreurDocumentaire('ETAG_CONFLIT')
        if (perdreReponse) throw new ErreurDocumentaire('ECRITURE_INCERTAINE')
      }
    }
  }
  const a = stockage(premier)
  const b = stockage(deuxieme)
  assert.equal(await collecterAlertesDocumentaires(a,'2026-12-10T11:59:59Z'),0)
  const collectes = await Promise.all([
    collecterAlertesDocumentaires(a,publication),collecterAlertesDocumentaires(b,publication)
  ])
  assert.deepEqual(collectes.sort(),[0,1])
  const rappel = '2026-12-13T12:00:00Z'
  assert.equal(await collecterAlertesDocumentaires(stockage(premier,true),rappel),1)
  await premier.end()
  ferme = true
  assert.equal(await collecterAlertesDocumentaires(b,rappel),0)
  const direction = { acteur, autoriserAlerte:async () => true }
  const alertes = await lireAlertesDocumentaires(b,direction)
  assert.deepEqual(alertes.map(alerte=>alerte.type),['expiration_7j','publication'])
  await marquerAlertesLues(b,direction,[alertes[0].id],rappel)
  assert.equal((await lireAlertesDocumentaires(stockage(deuxieme),direction))[0].lue,true)
})
