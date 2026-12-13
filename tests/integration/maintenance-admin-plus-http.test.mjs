import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'

test('la recette Admin+ locale exige son propre enrôlement TOTP avant les indicateurs techniques', async t=>{
  const { hote, origine }=await lancerRecetteLocale({ role:'SUPER_ADMIN',modeCatalogue:'v3' })
  t.after(()=>hote.close())
  const cookies=new Map()
  async function appeler(path,body) {
    const reponse=await fetch(origine+path,{ method:body?'POST':'GET',headers:{
      origin:origine,'content-type':'application/json',cookie:[...cookies.values()].join('; ')
    },body:body?JSON.stringify(body):undefined })
    for(const ligne of reponse.headers.getSetCookie()) {
      const pair=ligne.split(';',1)[0], position=pair.indexOf('='), nom=pair.slice(0,position)
      if(position+1===pair.length) cookies.delete(nom)
      else cookies.set(nom,pair)
    }
    return reponse
  }
  const login=await appeler('/api/auth/sign-in/username',{ username:'test_compte',password })
  assert.equal((await login.json()).etape,'enrollement')
  assert.equal((await appeler('/api/admin/documents/stockage')).status,403)
  const { totpURI }=await (await appeler('/api/auth/two-factor/enable',{ password })).json()
  assert.equal((await appeler('/api/auth/two-factor/verify-totp',{ code:codeFictif(totpURI) })).status,200)
  assert.equal((await (await appeler('/api/auth/get-session')).json()).session.role,'SUPER_ADMIN')
  const stockage=await (await appeler('/api/admin/documents/stockage')).json()
  assert.equal(stockage.suppressionsLogiquesEnAttente,0)
})
