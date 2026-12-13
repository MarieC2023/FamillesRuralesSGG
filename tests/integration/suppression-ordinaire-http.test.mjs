import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

test('une session Direction valide ancienne peut confirmer la suppression irréversible d’un document ordinaire', async t => {
  const { hote, origine, fixture, releverCatalogue } = await lancerRecetteLocale({ modeCatalogue:'v3', pdfHistoriques:true })
  t.after(() => hote.close())
  const connexion = await fetch(origine+'/api/auth/sign-in/username',{
    method:'POST', headers:{ origin:origine,'content-type':'application/json' },
    body:JSON.stringify({ username:'test_compte',password })
  })
  assert.equal(connexion.status,200)
  const cookie = connexion.headers.getSetCookie().map(entree=>entree.split(';',1)[0]).join('; ')
  const base = '/api/admin/documents'
  const documentId = randomUUID()
  const ecrire = (chemin,body,origin=origine) => fetch(origine+chemin,{
    method:'POST',headers:{ origin,cookie,'content-type':'application/json','idempotency-key':randomUUID() },
    body:JSON.stringify(body)
  })
  assert.equal((await ecrire(base,{ documentId,category:'restauration.menus',slot:null,title:'Brouillon de recette' })).status,201)
  assert.equal((await ecrire(base+'/actions',{ documentId,version:1,action:'mettre_corbeille' })).status,200)
  for(const session of fixture.data.session) session.createdAt = new Date(Date.now()-61_000)
  const supprimer = { documentId,version:2,action:'supprimer_definitivement' }
  assert.equal((await ecrire(base+'/actions',supprimer)).status,400)
  assert.equal((await ecrire(base+'/actions',{ ...supprimer,confirmer:true },'https://autre.example.invalid')).status,403)
  assert.equal((await ecrire(base+'/actions',{ ...supprimer,confirmer:true,version:1 })).status,409)
  assert.equal((await ecrire(base+'/actions',{ ...supprimer,confirmer:true })).status,200)
  const doc = await (await fetch(origine+base+'/'+documentId,{ headers:{ cookie } })).json()
  assert.equal(doc.suppressionConfirmee,true)
  assert.equal(doc.recuperable,false)
  assert.equal((await ecrire(base+'/actions',{ documentId,version:3,action:'restaurer' })).status,409)
  assert.equal(releverCatalogue().documents[documentId].trash.purgeAnticipee,true)
  const stockage = await (await fetch(origine+base+'/stockage',{ headers:{ cookie } })).json()
  assert(!Object.hasOwn(stockage,'suppressionsLogiquesEnAttente'))
})
