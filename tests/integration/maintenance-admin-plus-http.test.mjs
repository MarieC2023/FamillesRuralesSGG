import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerRoutesMaintenance } from '../../server/documents/maintenance-http.js'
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
  const maintenance='/api/admin/documents/maintenance'
  assert.equal((await appeler(maintenance)).status,403)
  const login=await appeler('/api/auth/sign-in/username',{ username:'test_compte',password })
  assert.equal((await login.json()).etape,'enrollement')
  assert.equal((await appeler('/api/admin/documents/stockage')).status,403)
  assert.equal((await appeler(maintenance)).status,403)
  const { totpURI }=await (await appeler('/api/auth/two-factor/enable',{ password })).json()
  assert.equal((await appeler('/api/auth/two-factor/verify-totp',{ code:codeFictif(totpURI) })).status,200)
  assert.equal((await (await appeler('/api/auth/get-session')).json()).session.role,'SUPER_ADMIN')
  const stockage=await (await appeler('/api/admin/documents/stockage')).json()
  assert.equal(stockage.suppressionsLogiquesEnAttente,0)
  const reponse=await appeler(maintenance)
  assert.equal(reponse.status,200)
  assert.match(reponse.headers.get('cache-control'), /no-store/)
  const rapport=await reponse.json()
  assert.equal(rapport.services.api.etat,'operationnel')
  assert.equal(rapport.services.blob.etat,'non_verifie')
  assert.equal(rapport.services.neon.etat,'non_verifie')
  assert.equal(rapport.stockage.quotaOctets,null)
  assert.equal(Object.values(rapport.stockage.repartition).reduce((a,b)=>a+b,0),rapport.stockage.octetsCatalogue)
})

test('politique d’alertes : arrêt Admin+ sans preuve fraîche et reprise protégée', async () => {
  const origine = 'http://127.0.0.1:49123'
  const chemin = '/api/admin/documents/maintenance/politique-alertes'
  const url = new URL(origine + chemin)
  const commandes = []
  let autorise = false, fraiche = false
  const routes = creerRoutesMaintenance({
    origine, horloge: () => '2026-12-22T12:00:00Z',
    lireContexte: async () => ({ acteur: { id: '00000000-0000-4000-8000-000000000075' },
      autoriserMaintenance: async options => autorise && (!options?.fraiche || fraiche) }),
    ouvrirPool: async () => ({ query: async (sql, args) => {
      assert.match(sql, /UPDATE app_alertes\.politique/)
      commandes.push(args)
      return { rows: [{ revision: 1 }] }
    } }),
    lireObjet: requete => requete.json(),
    json: (code, corps) => Response.json(corps, { status: code }),
    erreur: (code, erreur) => Response.json({ erreur }, { status: code })
  })
  const requete = (corps, source = origine) =>
    routes(new Request(url, { method: 'PUT', headers: { origin: source }, body: JSON.stringify(corps) }), url)
  const arret = { revision: 0, suspendu: true }
  const reprise = { revision: 0, suspendu: false, jour: 10, mois: 100, essais: 3 }
  assert.equal((await requete(arret)).status, 403)
  autorise = true
  assert.equal((await requete(arret, 'http://127.0.0.1:49124')).status, 403)
  assert.equal((await requete(reprise)).status, 403)
  assert.equal(commandes.length, 0)
  assert.equal((await requete(arret)).status, 200)
  assert.deepEqual(commandes[0].slice(0, 5), [0, true, undefined, undefined, undefined])
  fraiche = true
  assert.equal((await requete({ ...reprise, essais: 4 })).status, 400)
  assert.equal((await requete(reprise)).status, 200)
})
