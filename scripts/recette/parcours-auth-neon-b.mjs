import { randomBytes, randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { ORIGINE_RECETTE } from '../../server/auth/configuration.js'
import { cleCompteur } from '../../server/auth/limitation.js'
import { dansTransaction } from '../../server/auth/transaction.js'
import { construireRuntimeQualificationNeonB } from '../auth/runtime-qualification-neon-b.js'
import { verifierSessionsNeonB } from './qualifier-sessions-neon-b.mjs'

const ipFictive = '192.0.2.31'
const parametresHttp = { APP_ENV:'recette', VERCEL_ENV:'preview',
  VERCEL_GIT_COMMIT_REF:'develop', VERCEL_REGION:'fra1' }

class RefusParcours extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new RefusParcours(statut)
}

function cookies(reponse) {
  return reponse.headers.getSetCookie().map(entete => entete.split(';',1)[0]).join('; ')
}

function enMemoire(runtime) {
  const handler = creerPointEntreeAuth(parametresHttp,() => runtime)
  return (methode, chemin, corps, cookie = '') => handler(new Request(ORIGINE_RECETTE + chemin,{
    method:methode, headers:{ origin:ORIGINE_RECETTE, cookie, 'content-type':'application/json',
      'x-vercel-forwarded-for':ipFictive },
    body:corps === undefined ? undefined : JSON.stringify(corps)
  }))
}

function genererCampagne() {
  const prefixe = 'nb' + randomBytes(10).toString('hex')
  const config = {
    origine:ORIGINE_RECETTE, authSecret:randomBytes(32).toString('hex'),
    limiteSecret:randomBytes(32), cleActivation:randomBytes(32),
    maxCompteurs:4096, fraicheurSecondes:120, recuperationIp:{ max:5,secondes:60 }
  }
  const inventaire = { prefixe,admin:randomUUID(),manager:null,compteurs:[] }
  const memoriser = (dimension,valeur) => {
    const hex = cleCompteur(config.limiteSecret,dimension,valeur).toString('hex')
    if (!inventaire.compteurs.some(([type,cle]) => type === dimension && cle === hex)) inventaire.compteurs.push([dimension,hex])
  }
  for (const dimension of ['connexion_ip','activation_ip','recuperation_ip']) memoriser(dimension,ipFictive)
  for (const profil of ['admin','resto']) memoriser('connexion_identifiant',prefixe + '_' + profil)
  memoriser('activation_globale','service')
  return { memoriser,inventaire,config }
}

async function configurerDirection(pool,id,username,mot) {
  const hache = await hashPassword(mot)
  await dansTransaction(pool,async client => {
    await client.query(`
      INSERT INTO app_auth."user" (id,name,email,"emailVerified",username,"displayUsername")
      VALUES ($1,'Fixture Neon B direction',$2,false,$3,$3)
    `,[id,id+'@comptes.invalid',username])
    await client.query("INSERT INTO app_auth.profil_securite (user_id,role,etat) VALUES ($1,'ADMIN','actif')",[id])
    await client.query(`
      INSERT INTO app_auth.account (id,"accountId","providerId","userId",password,"updatedAt")
      VALUES ($1,$2::uuid::text,'credential',$2::uuid,$3,clock_timestamp())
    `,[randomUUID(),id,hache])
  })
}

async function parcours({ transports, inventaire, memoriser, journal }) {
  const [direct,pooler] = transports.map(enMemoire)
  const { prefixe,admin } = inventaire
  const direction = prefixe + '_admin'
  const resto = prefixe + '_resto'
  const motDirection = randomBytes(28).toString('hex')
  const [motInitial,motChange,motRecupere] = Array.from({ length:3 },() => randomBytes(28).toString('hex'))

  async function post(http, chemin, corps, cookie, attendu, statut) {
    const reponse = await http('POST',chemin,corps,cookie)
    exiger(reponse.status === attendu,statut)
    return reponse
  }
  async function connexion(http,username,password) {
    const reponse = await post(http,'/api/auth/sign-in/username',{ username,password },'',200,'CONNEXION_REFUSEE')
    const cookie = cookies(reponse)
    exiger(cookie,'SESSION_NON_EMISE')
    return cookie
  }
  async function verifierSession(http,cookie,role) {
    const reponse = await http('GET','/api/auth/get-session',undefined,cookie)
    const corps = await reponse.json()
    exiger(reponse.status === 200 && (role ? corps.session?.role === role : corps.session === null),
      'LECTURE_SESSION_INATTENDUE')
  }

  await configurerDirection(transports[0].pool,admin,direction,motDirection)
  const cookieDirection = await connexion(pooler,direction,motDirection)
  await verifierSession(direct,cookieDirection,'ADMIN')
  journal('DIRECTION','PERSISTANCE_INTER_TRANSPORT_OK')

  const comptes = '/api/admin/comptes'
  const creer = await post(pooler,comptes,{ identifiant:resto, nom:'Fixture Neon B restauration', role:'MANAGER' },
    cookieDirection,201,'INVITATION_REFUSEE')
  const premiere = await creer.json()
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
  exiger(uuid.test(premiere.id) && premiere.id !== admin && uuid.test(premiere.invitation?.reference) &&
    /^[0-9]{4}-[0-9]{4}$/.test(premiere.invitation?.code), 'INVITATION_INATTENDUE')
  inventaire.manager = premiere.id
  const compte = comptes + '/' + premiere.id
  const { invitation } = await (await post(direct,compte+'/recuperation',{ revision:0 },cookieDirection,200,'ROTATION_REFUSEE')).json()
  exiger(uuid.test(invitation?.reference) && invitation.reference !== premiere.invitation.reference &&
    /^[0-9]{4}-[0-9]{4}$/.test(invitation.code),'ROTATION_INATTENDUE')
  for (const reference of [premiere.invitation.reference,invitation.reference]) memoriser('activation_invitation',reference)
  const routeActivation = '/api/auth/invitation/activer'
  const activer = objet => ({ reference:objet.reference,code:objet.code,password:motInitial })
  await post(pooler,routeActivation,activer(premiere.invitation),'',401,'ANCIEN_CODE_ACCEPTE')
  const activations = await Promise.all([direct,pooler].map(http => http('POST',routeActivation,activer(invitation))))
  const statuts = activations.map(x => x.status).sort()
  exiger(statuts[0] === 200 && statuts[1] === 401 &&
    !activations.find(x => x.status === 200).headers.has('set-cookie'),'ACTIVATION_CONCURRENTE_INATTENDUE')
  await post(direct,routeActivation,activer(invitation),'',401,'REJEU_ACTIVATION_ACCEPTE')
  journal('INVITATION','ROTATION_ET_USAGE_UNIQUE_OK')

  const cookieResto = await connexion(direct,resto,motInitial)
  await verifierSession(pooler,cookieResto,'MANAGER')
  const interdit = await pooler('GET',comptes,undefined,cookieResto)
  exiger(interdit.status === 403,'PERMISSION_RESTAURATION_EXCESSIVE')
  await post(pooler,'/api/auth/reauthentifier',{ password:motInitial },cookieResto,200,'REAUTHENTIFICATION_REFUSEE')
  await post(direct,'/api/auth/mot-de-passe/modifier',{ ancien:motInitial,nouveau:motChange },cookieResto,200,'CHANGEMENT_REFUSE')
  await verifierSession(pooler,cookieResto,null)
  journal('RESTAURATION','PERMISSIONS_REAUTHENTIFICATION_ET_REVOCATION_OK')

  async function revision() {
    const { rows:[profil] } = await transports[0].pool.query(
      'SELECT revision_acces FROM app_auth.profil_securite WHERE user_id = $1',[premiere.id])
    exiger(Number.isInteger(profil?.revision_acces),'REVISION_ABSENTE')
    return profil.revision_acces
  }
  const recuperation = await (await post(pooler,compte+'/recuperation',
    { revision:await revision() },cookieDirection,200,'RECUPERATION_REFUSEE')).json()
  exiger(uuid.test(recuperation.invitation?.reference) && recuperation.invitation.validiteSecondes === 172800 &&
    /^[0-9]{4}-[0-9]{4}$/.test(recuperation.invitation.code),'RECUPERATION_INATTENDUE')
  memoriser('activation_invitation',recuperation.invitation.reference)
  await post(direct,'/api/auth/sign-in/username',{ username:resto,password:motChange },'',401,'ANCIEN_ACCES_ACCEPTE')
  const recuperer = { ...activer(recuperation.invitation),password:motRecupere }
  await post(direct,routeActivation,recuperer,'',200,'CONSOMMATION_REFUSEE')

  const cookieActif = await connexion(pooler,resto,motRecupere)
  const changement = { etat:'desactive',revision:await revision() }
  const statut = (await Promise.all([direct,pooler].map(http => http('PATCH',compte,changement,cookieDirection))))
    .map(x => x.status).sort()
  exiger(statut[0] === 200 && statut[1] === 409,'DESACTIVATION_CONCURRENTE_INATTENDUE')
  await verifierSession(direct,cookieActif,null)
  await post(pooler,'/api/auth/sign-in/username',{ username:resto,password:motRecupere },
    '',401,'RECONNEXION_COMPTE_DESACTIVE')
  journal('RECUPERATION','DESACTIVATION_ET_SESSION_REVOQUEE_OK')
}

export async function qualifierParcoursNeonB({ directe, pooler, postgres, PostgresJSDialect, ouvrirProprietaire, journal }) {
  if (!await verifierSessionsNeonB({ directe,pooler,postgres,journal })) return false
  let proprietaire
  let phase = 'PREUVE_INITIALE'
  let parcoursOk = false
  const transports = []
  const campagne = genererCampagne()
  try {
    proprietaire = await ouvrirProprietaire()
    journal(phase,'MATRICE_ET_BASE_VIDE_OK')
    phase = 'PARCOURS'
    // Garder les deux noms de fixtures retrouvables même si le processus s'interrompt.
    journal('FIXTURES',campagne.inventaire.prefixe)
    for (const transport of ['direct','pooler']) {
      const runtime = construireRuntimeQualificationNeonB({ directe,pooler,transport,config:campagne.config },
        { postgres:options => postgres({ ...options,onnotice:false }),PostgresJSDialect })
      transports.push(runtime)
    }
    await parcours({ ...campagne,transports,journal })
    parcoursOk = true
  } catch (erreur) {
    // Seuls les statuts du banc et du processus propriétaire peuvent sortir.
    const preuves = ['CAMPAGNE_DEJA_OUVERTE','BASE_APPLICATION_NON_VIDE','CONTEXTE_NETTOYAGE_REFUSE',
      'MATRICE_AVANT_PARCOURS_REFUSEE']
    journal(phase,erreur instanceof RefusParcours || preuves.includes(erreur?.message)
      ? erreur.message : 'ECHEC_EXPURGE')
  }

  const fermetures = await Promise.allSettled(transports.map(runtime => runtime.pool.end()))
  try {
    if (!proprietaire) return false
    if (fermetures.some(statut => statut.status === 'rejected')) {
      journal('FERMETURE','NETTOYAGE_SUSPENDU')
      return false
    }
    const preuves = await proprietaire.nettoyer(campagne.inventaire)
    journal('NETTOYAGE','COMMIT_OK','comptes=' + preuves.comptesSupprimes,'compteurs=' + preuves.compteursSupprimes)
    await proprietaire.verifierApresFermeture()
    journal('ABSENCE','OK_CONNEXION_FRAICHE')
    return parcoursOk
  } catch (erreur) {
    const autorises = ['IDENTITE_FIXTURE_INATTENDUE','RESIDU_OU_DONNEE_ETRANGERE','NETTOYAGE_ANNULE',
      'COMMIT_NETTOYAGE_INCERTAIN','ROLLBACK_NETTOYAGE_INCERTAIN','ABSENCE_NON_CONFIRMEE']
    journal('NETTOYAGE',autorises.includes(erreur?.message) ? erreur.message : 'NETTOYAGE_INCOMPLET')
    return false
  } finally { await proprietaire?.fermer().catch(() => {}) }
}
