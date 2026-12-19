import assert from 'node:assert/strict'
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { betterAuth } from 'better-auth'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { ORIGINE_RECETTE, optionsBetterAuth } from '../../server/auth/configuration.js'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { activerAvecCode, emettreActivation, revoquerActivation } from '../../server/auth/activation-code.js'
import { dansTransaction } from '../../server/auth/transaction.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'
import { construireRuntimeQualificationNeonB } from '../../scripts/auth/runtime-qualification-neon-b.js'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

async function inviter(pool, role = 'MANAGER') {
  const id = randomUUID()
  const identifiant = 't_' + id.replaceAll('-', '').slice(0,20)
  await pool.query(`
    INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername")
    VALUES ($1,'Fixture locale',$2,false,$3,$3)
  `, [id,id+'@comptes.invalid',identifiant])
  await pool.query("INSERT INTO app_auth.profil_securite (user_id, role, etat) VALUES ($1,$2,'invite')",[id,role])
  return id
}

test('activation persistante, rotation, concurrence et consommation atomique', async t => {
  const premier = ouvrirPoolPostgresLocal('fr_recette_service')
  const deuxieme = ouvrirPoolPostgresLocal('fr_recette_service')
  const audit = ouvrirPoolPostgresLocal('postgres')
  let ferme = false
  t.after(async () => {
    if (!ferme) await premier.end()
    await deuxieme.end()
    await audit.end()
  })
  const cle = randomBytes(32)
  const config = { limiteSecret:randomBytes(32), maxCompteurs:4096 }
  const id = await inviter(premier, 'ADMIN')
  const secretDeRecette = 'mot de passe permanent uniquement fictif'
  let demandesHachage = 0
  const choix = async () => { demandesHachage++; return hashPassword(secretDeRecette) }
  const emettre = (pool, titulaire) => dansTransaction(pool, client => emettreActivation(client, cle, titulaire))
  const ancien = await emettre(premier,id)
  assert(/^[0-9]{4}-[0-9]{4}$/.test(ancien.code))
  assert.equal(ancien.validiteSecondes,172800)
  const faux = ancien.code === '0000-0000' ? '0000-0001' : '0000-0000'
  const tentative = (pool, ip, invitation, code) => activerAvecCode(pool,{
    config, cle, ip, reference:invitation.reference, code, choisirMotDePasse:choix
  })
  const essais = await Promise.all(Array.from({ length:7 }, (_, index) =>
    tentative(index % 2 ? premier : deuxieme, '192.0.2.'+(index+1), ancien, faux)))
  assert.equal(essais.filter(resultat=>resultat.etat === 'invalide').length,5)
  assert.equal(essais.filter(resultat=>resultat.etat === 'limite').length,2)
  await premier.end()
  ferme = true
  const bloque = await tentative(deuxieme,'192.0.2.10',ancien,ancien.code)
  assert.equal(bloque.etat,'limite')
  assert(bloque.attente > 0 && bloque.attente <= 1800)
  assert.equal(demandesHachage,0)

  const revoque = await emettre(deuxieme,id)
  await dansTransaction(deuxieme, client => revoquerActivation(client,id))
  assert.equal((await tentative(deuxieme,'192.0.2.11',revoque,revoque.code)).etat,'invalide')
  const invitation = await emettre(deuxieme,id)
  assert.notEqual(invitation.reference,ancien.reference)

  const { rows:[stocke] } = await deuxieme.query(`SELECT empreinte, extract(epoch FROM expire_le-emis_le) AS duree
    FROM app_auth.code_activation WHERE id = $1`,[invitation.reference])
  assert.equal(stocke.empreinte.length,32)
  const empreinteAttendue = createHmac('sha256',cle).update(JSON.stringify([
    'activation:v1',invitation.reference,id,invitation.code.replace('-','')
  ])).digest()
  assert.deepEqual(stocke.empreinte,empreinteAttendue)
  assert(Number(stocke.duree) > 172799 && Number(stocke.duree) <= 172800)
  await assert.rejects(deuxieme.query('UPDATE app_auth.code_activation SET empreinte = empreinte WHERE id = $1',
    [invitation.reference]),{ code:'42501' })

  const activateurs = await Promise.all([tentative(deuxieme,'192.0.2.12',invitation,invitation.code),
    tentative(deuxieme,'192.0.2.13',invitation,invitation.code.replace('-',''))])
  assert.deepEqual(activateurs.map(x=>x.etat).sort(),['active','invalide'])
  assert.deepEqual(await tentative(deuxieme,'192.0.2.14',invitation,invitation.code),
    { etat:'invalide',motif:'ACTIVATION_DEJA_UTILISEE' })
  const { rows:[resultat] } = await deuxieme.query(`SELECT p.etat, p.revision_acces, a.password,
    p.user_id
    FROM app_auth.profil_securite p JOIN app_auth.account a ON p.user_id = a."userId" WHERE p.user_id = $1`,[id])
  assert.equal(resultat.etat,'actif')
  assert.equal(resultat.revision_acces,1)
  await assert.rejects(deuxieme.query('SELECT count(*) FROM app_auth.journal_securite'),{ code:'42501' })
  const { rows:[journal] } = await audit.query("SELECT count(*)::integer AS total FROM app_auth.journal_securite WHERE cible_id = $1 AND action = 'compte_active'",[id])
  assert.equal(journal.total,1)
  assert(await verifyPassword({ hash:resultat.password, password:secretDeRecette }))
  const adminPlus = await inviter(deuxieme,'SUPER_ADMIN')
  assert.equal(await emettre(deuxieme,adminPlus),null)

  const expire = await inviter(deuxieme)
  const reference = randomUUID()
  const chiffres = '12345678'
  const empreinte = createHmac('sha256',cle).update(JSON.stringify(['activation:v1',reference,expire,chiffres])).digest()
  await deuxieme.query(`INSERT INTO app_auth.code_activation
    (id, titulaire_id, revision_acces, empreinte, emis_le, expire_le)
    VALUES ($1,$2,0,$3,now() - interval '49 hours',now() - interval '1 hour')`,[reference,expire,empreinte])
  assert.deepEqual(await tentative(deuxieme,'192.0.2.15',{ reference },chiffres),
    { etat:'invalide',motif:'ACTIVATION_EXPIREE' })
})

async function exercerInvitationHttp(t, pool, runtime) {
  t.after(() => pool.end())

  const direction = await inviter(pool,'ADMIN')
  const { rows:[titulaire] } = await pool.query('SELECT username FROM app_auth."user" WHERE id = $1',[direction])
  const password = 'Mot de passe fictif pour la direction'
  const config = runtime?.config ?? configurationInvitationFictive()
  const invitationDirection = await dansTransaction(pool,client => emettreActivation(client,config.cleActivation,direction))
  const auth = runtime?.auth ?? betterAuth(optionsBetterAuth({
    pool, origine:config.origine, authSecret:config.authSecret
  }))
  const fraicheurSecondes = 0
  const handler = creerPointEntreeAuth({ APP_ENV:'recette', VERCEL_ENV:'preview',
    VERCEL_GIT_COMMIT_REF:'develop', VERCEL_REGION:'fra1' }, () => ({ auth, pool, config:{ ...config, fraicheurSecondes } }))
  function requete(methode, path, corps, cookie = '', origin = ORIGINE_RECETTE, ip = '192.0.2.31') {
    return handler(new Request(ORIGINE_RECETTE + path, { method:methode,
      headers:{ origin, cookie, 'content-type':'application/json', 'x-vercel-forwarded-for':ip },
      body:JSON.stringify(corps) }))
  }
  const post = (...args) => requete('POST', ...args)
  const activation = '/api/auth/invitation/activer'
  const activationDirection = await post(activation,{
    reference:invitationDirection.reference,code:invitationDirection.code,password
  })
  assert.equal(activationDirection.status,200)
  assert.deepEqual(await activationDirection.json(),{ ok:true,identifiant:titulaire.username })
  const connexion = await post('/api/auth/sign-in/username',{ username:titulaire.username, password })
  assert.equal(connexion.status,200)
  const cookie = connexion.headers.getSetCookie().map(entete => entete.split(';',1)[0]).join('; ')
  const identifiant = 'resto_' + randomBytes(8).toString('hex')
  const ouvrirInvitation = await post('/api/admin/comptes',{ identifiant, nom:'Fixture restauration', role:'MANAGER' },cookie)
  assert.equal(ouvrirInvitation.status,201)
  assert.equal(ouvrirInvitation.headers.get('cache-control'),'no-store')
  const invitationInitiale = await ouvrirInvitation.json()
  assert(!('jeton' in invitationInitiale))
  assert(/^[0-9]{4}-[0-9]{4}$/.test(invitationInitiale.invitation.code))
  assert.equal(invitationInitiale.invitation.validiteSecondes,172800)

  const renouveler = await post('/api/admin/comptes/' + invitationInitiale.id + '/recuperation',{ revision:0 },cookie)
  assert.equal(renouveler.status,200)
  const { invitation } = await renouveler.json()
  assert(invitation.reference !== invitationInitiale.invitation.reference)
  const nouveau = 'Mot de passe fictif pour la restauration'
  const corps = { reference:invitation.reference, code:invitation.code, password:nouveau }
  assert.equal((await post(activation,corps,'','https://tiers.invalid')).status,403)
  const ancien = { reference:invitationInitiale.invitation.reference,
    code:invitationInitiale.invitation.code, password:nouveau }
  assert.equal((await post(activation,ancien)).status,401)
  const resultat = await post(activation,corps)
  assert.equal(resultat.status,200)
  assert.equal(resultat.headers.get('cache-control'),'no-store')
  assert.equal(resultat.headers.get('set-cookie'),null)
  assert.deepEqual(await resultat.json(),{ ok:true,identifiant })
  const dejaUtilise = await post(activation,corps)
  assert.equal(dejaUtilise.status,401)
  assert.deepEqual(await dejaUtilise.json(),{ erreur:'ACTIVATION_DEJA_UTILISEE' })
  const sessionRestauration = await post('/api/auth/sign-in/username',{ username:identifiant,password:nouveau })
  assert.equal(sessionRestauration.status,200)
  const restauration = sessionRestauration.headers.getSetCookie().map(entete => entete.split(';',1)[0]).join('; ')
  assert.equal((await post('/api/admin/comptes',{ identifiant:'refus_fixture',nom:'Refus',role:'MANAGER' },restauration)).status,403)

  const recuperer = await post('/api/admin/comptes/' + invitationInitiale.id + '/recuperation',{ revision:1 },cookie)
  assert.equal(recuperer.status,200)
  const recuperation = await recuperer.json()
  assert(!('jeton' in recuperation))
  assert.equal(recuperation.invitation.validiteSecondes,172800)
  assert.match(recuperation.invitation.code,/^[0-9]{4}-[0-9]{4}$/)
  assert.equal((await (await requete('GET','/api/auth/get-session',undefined,restauration)).json()).session,null)
  assert.equal((await post('/api/auth/sign-in/username',{ username:identifiant,password:nouveau })).status,401)
  const nouveauMotDePasse = nouveau + ' renouvelé'
  const refaire = { reference:recuperation.invitation.reference, code:recuperation.invitation.code, password:nouveauMotDePasse }
  assert.equal((await post(activation,refaire)).status,200)
  const rejeuRecuperation = await post(activation,refaire,'',ORIGINE_RECETTE,'192.0.2.32')
  assert.equal(rejeuRecuperation.status,401)
  assert.deepEqual(await rejeuRecuperation.json(),{ erreur:'ACTIVATION_DEJA_UTILISEE' })
  const { rows:[profil] } = await pool.query(
    'SELECT revision_acces FROM app_auth.profil_securite WHERE user_id = $1',[invitationInitiale.id])
  const connexionActive = await post('/api/auth/sign-in/username',{ username:identifiant,password:nouveauMotDePasse })
  assert.equal(connexionActive.status,200)
  const cookieActif = connexionActive.headers.getSetCookie().map(entete => entete.split(';',1)[0]).join('; ')
  const desactiver = () => requete('PATCH','/api/admin/comptes/' + invitationInitiale.id,
    { etat:'desactive', revision:profil.revision_acces },cookie)
  const resultats = await Promise.all([desactiver(),desactiver()])
  assert.deepEqual(resultats.map(reponse => reponse.status).sort(),[200,409])
  const sessionRevoquee = await requete('GET','/api/auth/get-session',undefined,cookieActif)
  assert.equal((await sessionRevoquee.json()).session,null)
  assert.equal((await post('/api/auth/sign-in/username',{ username:identifiant,password:nouveauMotDePasse })).status,401)
}

function configurationInvitationFictive() {
  return { origine:ORIGINE_RECETTE, authSecret:randomBytes(32).toString('hex'),
    limiteSecret:randomBytes(32), cleActivation:randomBytes(32),
    maxCompteurs:4096, fraicheurSecondes:60, recuperationIp:{ max:5, secondes:60 } }
}

test('les routes émettent, renouvellent et consomment une invitation sans ouvrir de session', t =>
  exercerInvitationHttp(t, ouvrirPoolPostgresLocal('fr_recette_service', { schemaAuth:true })))

test('le dialecte Postgres.js et Kysely candidat exécute le même parcours HTTP en boucle locale', {
  skip:process.env.FR_DIALECTE_POSTGRES_JS_LOCAL !== '1'
}, async t => {
  const prototype = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram')
  const verrou = await readFile(join(prototype, 'package-lock.json'))
  assert.equal(createHash('sha256').update(verrou).digest('hex'),
    '87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2')
  const resolution = createRequire(join(prototype, 'package.json'))
  const charger = nom => import(pathToFileURL(resolution.resolve(nom)).href)
  const [{ default:postgres }, { PostgresJSDialect }] =
    await Promise.all(['postgres', 'kysely-postgres-js'].map(charger))
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  const password = process.env.FR_PREPARATIONS_PG_FIXTURE
  assert(Number.isInteger(port) && port > 1024 && port <= 65535)
  assert(password)
  const uri = hote => 'postgresql://fr_recette_service:fixture@' + hote +
    '/neondb?sslmode=verify-full&channel_binding=require'
  const runtime = construireRuntimeQualificationNeonB({
    directe:uri(cibleNeonB.direct), pooler:uri(cibleNeonB.pooler), transport:'pooler',
    config:configurationInvitationFictive()
  }, {
    PostgresJSDialect,
    postgres(options) {
      assert.equal(options.host,cibleNeonB.pooler)
      assert.equal(options.channel_binding,'require')
      assert.equal(options.ssl.rejectUnauthorized,true)
      return postgres({ host:'127.0.0.1', port, database:'neondb', username:'fr_recette_service',
        password, ssl:false, max:2, connect_timeout:3, prepare:false, debug:false })
    }
  })
  await exercerInvitationHttp(t,runtime.pool,runtime)
})

test('le plafond global couvre des références et des origines distinctes', async t => {
  const pool = ouvrirPoolPostgresLocal('fr_recette_service')
  t.after(() => pool.end())
  const config = { limiteSecret:randomBytes(32), maxCompteurs:4096 }
  const cle = randomBytes(32)
  const tenter = (reference, code, index) => activerAvecCode(pool,{
    cle, config, ip:'198.51.100.'+(index+1), reference, code,
    choisirMotDePasse:() => assert.fail('Aucun hachage de mot de passe sans code vérifié')
  })
  const inconnues = await Promise.all(Array.from({ length:31 }, (_, index) => tenter(randomUUID(),'0000-0000',index)))
  assert(inconnues.every(resultat => resultat.etat === 'invalide'))
  const invitations = []
  for (let index = 0; index < 31; index++) {
    const titulaire = await inviter(pool)
    invitations.push(await dansTransaction(pool, client => emettreActivation(client,cle,titulaire)))
  }
  const reponses = await Promise.all(invitations.map(({ reference, code }, index) =>
    tenter(reference, code === '0000-0000' ? '0000-0001' : '0000-0000', index)))
  assert.equal(reponses.filter(x=>x.etat === 'invalide').length,30)
  assert.equal(reponses.filter(x=>x.etat === 'limite').length,1)
})
