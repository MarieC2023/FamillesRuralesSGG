import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evenementsAlertes, collecterAlertesDocumentaires, lireAlertesDocumentaires, marquerAlertesLues } from '../../server/documents/alertes.js'
import { acteur, documentaire, id, portMemoire } from './fixtures.mjs'
import { normaliserPublication } from '../../server/documents/regles.js'

test('les alertes planifiées persistent sans session et les lectures restent propres au compte', async () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const doc = catalogue.documents[id(1)]
  const ancienne = doc.current
  ancienne.altText = 'Menu de recette'
  catalogue.files[ancienne.fileId].mediaType = 'image/webp'
  doc.next = { ...ancienne, startAt:'2026-12-10T12:00:00Z', endAt:'2026-12-20T12:00:00Z' }
  const stockage = { ...portMemoire(catalogue), modeCatalogue:'v3' }
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T11:59:59Z'), 0)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T12:00:00Z'), 0)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-13T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-19T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-20T12:00:00Z'), 2)
  const persistance = { ...portMemoire(stockage.lireEtat()), modeCatalogue:'v3' }
  const direction = { acteur, autoriserAlerte:async () => true }
  const autre = { ...direction, acteur:id(199) }
  const sansDroit = { ...direction, autoriserAlerte:async () => false }
  const ouvertes = await lireAlertesDocumentaires(persistance,direction)
  assert.deepEqual(new Set(ouvertes.map(ev=>ev.type)),new Set(['publication','expiration_7j','expiration_1j','expiration','visuel_absent']))
  const ids = ouvertes.map(ev=>ev.id)
  await assert.rejects(marquerAlertesLues(persistance,sansDroit,ids,'2026-12-20T12:10:00Z'), { code:'DOCUMENT_INDISPONIBLE' })
  assert.deepEqual(await lireAlertesDocumentaires(persistance,sansDroit),[])
  const avant = persistance.lireEtat().revision
  await marquerAlertesLues(persistance,direction,ids,'2026-12-20T12:10:00Z')
  await marquerAlertesLues(persistance,direction,ids,'2026-12-20T12:10:01Z')
  assert.equal(persistance.lireEtat().revision,avant+1)
  assert((await lireAlertesDocumentaires(persistance,direction)).every(ev=>ev.lue))
  assert((await lireAlertesDocumentaires(persistance,autre)).every(ev=>!ev.lue))
})

test('deux instances concurrentes ne dupliquent ni la notification ni sa lecture', async () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const doc = catalogue.documents[id(1)]
  doc.current.altText = 'Menu de recette'
  catalogue.files[doc.current.fileId].mediaType = 'image/webp'
  const date = '2026-12-10T12:00:00Z'
  doc.next = { ...doc.current, startAt:date }

  const commun = portMemoire(catalogue)
  function deuxInstancesEnConcurrence() {
    const { promise, resolve } = Promise.withResolvers()
    let premieresLectures = 0
    const lireCatalogue = async options => {
      const reponse = await commun.lireCatalogue(options)
      if (++premieresLectures === 2) resolve()
      await promise
      return reponse
    }
    return [{ ...commun, modeCatalogue:'v3', lireCatalogue }, { ...commun, modeCatalogue:'v3', lireCatalogue }]
  }

  const collecte = await Promise.all(deuxInstancesEnConcurrence().map(port => collecterAlertesDocumentaires(port,date)))
  assert.deepEqual(collecte.sort(),[0,1])
  assert.equal(commun.lireEtat().notificationsMetier.evenements.length,1)
  const { id: notification } = commun.lireEtat().notificationsMetier.evenements[0]
  const contexte = { acteur, autoriserAlerte:async () => true }
  await Promise.all(deuxInstancesEnConcurrence().map(port => marquerAlertesLues(port,contexte,[notification],date)))
  assert.deepEqual(commun.lireEtat().notificationsMetier.lectures,[{ id:notification, acteur, lueLe:date }])
  assert.equal(commun.lireEtat().revision,catalogue.revision+2)
  assert.equal(commun.traces.filter(trace=>trace === 'ecriture-conditionnelle').length,4)
})

test('une collecte incertaine confirme une ecriture observable sans rejouer la mutation', async () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const doc = catalogue.documents[id(1)]
  doc.current.altText = 'Menu de recette'
  catalogue.files[doc.current.fileId].mediaType = 'image/webp'
  const date = '2026-12-10T12:00:00Z'
  doc.next = { ...doc.current, startAt:date }

  const stockage = { ...portMemoire(catalogue), modeCatalogue:'v3' }
  const autreInstance = { ...stockage }
  stockage.injecter('avant')
  await assert.rejects(collecterAlertesDocumentaires(stockage,date), { code:'ECRITURE_A_RECONCILIER' })
  assert.equal(stockage.lireEtat().notificationsMetier,undefined)
  assert.equal(stockage.traces.filter(trace=>trace === 'ecriture-conditionnelle').length,1)

  stockage.injecter('apres')
  assert.equal(await collecterAlertesDocumentaires(autreInstance,date),1)
  assert.equal(await collecterAlertesDocumentaires(stockage,date),0)
  assert.equal(stockage.lireEtat().notificationsMetier.evenements.length,1)
  assert.equal(stockage.traces.filter(trace=>trace === 'ecriture-conditionnelle').length,2)
})

test('une publication immédiate ne devient pas une notification de programmation', () => {
  const catalogue = documentaire()
  const documentId = id(1)
  const doc = catalogue.documents[documentId]
  const ancien = '2026-12-10T12:00:00Z'
  const debut = '2026-12-11T12:00:00Z'
  const immediat = '2026-12-12T12:00:00Z'
  doc.next = { ...doc.current, startAt: debut }
  const action = (at, numero) => ({ id:id(numero), documentId, action:'publier', at })
  catalogue.documentEvents.push(action(ancien, 222))
  const publications = date => evenementsAlertes(catalogue, date).filter(evenement =>
    evenement.type === 'publication' && evenement.documentId === documentId)

  assert.deepEqual(publications(ancien), [])
  assert.equal(publications(debut).length, 1)
  catalogue.documents[documentId] = normaliserPublication(doc, debut)
  assert.equal(publications(debut).length, 1)

  catalogue.documents[documentId].current.startAt = immediat
  catalogue.documentEvents.push(action(immediat, 223))
  assert.deepEqual(publications(immediat), [])
})
