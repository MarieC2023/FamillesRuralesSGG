import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { creerCompositionLocale } from './composition-locale.mjs'
import { empreinteRendu } from './depot-pdf-local.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

test('la préparation multifichier est liée à la session et son rattachement est rejouable une seule fois', async t => {
  const { hote, origine, releverCatalogue }=await lancerRecetteLocale({ modeCatalogue:'v3', pdfHistoriques:true,
    compositionLocale:creerCompositionLocale(async octets=>({ type:'application/pdf', nombrePages:1,
      sha256:empreinteRendu(octets), derives:[{ numero:1,octets:Buffer.from('WebP de fixture') }] })) })
  t.after(()=>hote.close())
  async function connecter() {
    const reponse=await fetch(origine+'/api/auth/sign-in/username',{
      method:'POST',headers:{ origin:origine,'content-type':'application/json' },
      body:JSON.stringify({ username:'test_compte',password })
    })
    assert.equal(reponse.status,200)
    return reponse.headers.getSetCookie().map(entree=>entree.split(';',1)[0]).join('; ')
  }
  const cookie=await connecter()
  const api='/api/admin/documents'
  const documentId=randomUUID()
  const id=randomUUID()
  const operation=randomUUID()
  function poster(chemin,body,headers={},session=cookie) {
    return fetch(origine+chemin,{ method:'POST',headers:{ origin:origine,cookie:session,
      'content-type':'application/json','idempotency-key':operation,...headers },
    body:Buffer.isBuffer(body)?body:JSON.stringify(body) })
  }
  assert.equal((await poster(api,{ documentId,category:'restauration.menus',slot:null,title:'Brouillon de fixture' })).status,201)
  const base=api+'/'+documentId+'/composer-local'
  const miniature=base+'/'+id+'/1?version=1'
  const document=Buffer.from('Original de fixture')
  const entetes={ 'x-document-version':'1','x-document-file-id':id,'x-usage-fichier':'visuel' }
  assert.equal((await poster(base,document,entetes,'')).status,403)
  assert.deepEqual(await (await poster(base,document,entetes)).json(),[1])
  assert.deepEqual(await (await poster(base,document,entetes)).json(),[1])
  assert.equal((await poster(base,Buffer.from('changement'),entetes)).status,409)
  assert.equal((await fetch(origine+miniature)).status,403)
  assert.equal((await fetch(origine+miniature,{ headers:{ cookie } })).status,200)
  const autre = await connecter()
  assert.equal((await fetch(origine+miniature,{ headers:{ cookie:autre } })).status,404)
  const commande={ fichiers:[{ id,nom:'origine.pdf' }],pages:[{ fichier:id,numero:1 }],annexes:[] }
  entetes['idempotency-key']=randomUUID()
  delete entetes['x-usage-fichier']
  const avant=await poster(base,commande,entetes)
  assert.equal(avant.status,200)
  const version=releverCatalogue().revision
  assert.deepEqual(await (await poster(base,commande,entetes)).json(),await avant.json())
  assert.equal(releverCatalogue().revision,version)
  assert.equal((await fetch(origine+'/api/documents/'+documentId)).status,404)
})
