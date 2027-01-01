import { fork } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { lireOptionsNeonB } from './qualifier-neon-b.mjs'
import { verifierLotNeonB } from './migrer-neon-b.mjs'

const racine = join(tmpdir(),'familles-rurales-prototypes-38c20f09','scram')
const matrice = 'db/controles/qualification-neon-b.sql'
const erreursNettoyage = new Set([
  'CAMPAGNE_DEJA_OUVERTE','BASE_APPLICATION_NON_VIDE','CONTEXTE_NETTOYAGE_REFUSE','MATRICE_AVANT_PARCOURS_REFUSEE',
  'INVENTAIRE_NETTOYAGE_REFUSE','IDENTITE_FIXTURE_INATTENDUE','RESIDU_OU_DONNEE_ETRANGERE',
  'NETTOYAGE_ANNULE','COMMIT_NETTOYAGE_INCERTAIN','ROLLBACK_NETTOYAGE_INCERTAIN','ABSENCE_NON_CONFIRMEE'
])

async function verifierEnvironnement() {
  const sources = await verifierLotNeonB()
  const verrou = await readFile(join(racine,'package-lock.json'))
  if (createHash('sha256').update(verrou).digest('hex') !==
      '87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2') throw new Error('VERROU_DIALECTE_REFUSE')
  for (const [module,version] of [
    ['kysely','0.29.9'],['kysely-postgres-js','5.1.0'],['postgres','4.3.0']
  ]) {
    const meta = JSON.parse(await readFile(join(racine,'node_modules',module,'package.json'),'utf8'))
    if (meta.version !== version) throw new Error('VERSION_DIALECTE_REFUSEE')
  }
  const manifeste = JSON.parse(await readFile(new URL('../../node_modules/better-auth/package.json',import.meta.url),'utf8'))
  if (manifeste.version !== '1.7.29') throw new Error('VERSION_BETTER_AUTH_REFUSEE')
  return sources
}

async function chargerPostgres() {
  return (await import(pathToFileURL(join(racine,'node_modules','postgres','src','index.js')).href)).default
}

function travailleur() {
  const pret = verifierEnvironnement().then(async sources => ({
    sources, postgres:await chargerPostgres(),
    ouvrir:(await import('./nettoyer-fixtures-neon-b.mjs')).ouvrirNettoyageNeonB
  })).catch(() => null)
  let proprietaire
  let etape = 'ouvrir'
  process.on('disconnect',() => {
    void proprietaire?.fermer().catch(() => {})
  })
  process.on('message',async message => {
    try {
      if (message.action === 'fermer') {
        await proprietaire?.fermer()
        process.send?.({ ok:true })
        return
      }
      if (message.action !== etape) throw new Error('SEQUENCE_IPC_REFUSEE')
      etape = null
      let resultat
      if (message.action === 'ouvrir') {
        const acces = await pret
        if (!acces || !process.connected) throw new Error('PROPRIETAIRE_INDISPONIBLE')
        proprietaire = await acces.ouvrir({ uri:message.valeur,postgres:acces.postgres,matrice:acces.sources.get(matrice) })
        if (!process.connected) { await proprietaire.fermer(); return }
        etape = 'nettoyer'
      } else if (message.action === 'nettoyer') {
        resultat = await proprietaire.nettoyer(message.valeur)
        etape = 'verifier'
      } else {
        await proprietaire.verifierApresFermeture()
      }
      process.send?.({ ok:true,resultat })
    } catch (erreur) {
      process.send?.({ ok:false,statut:erreursNettoyage.has(erreur?.message) ? erreur.message : 'ECHEC_PROPRIETAIRE' })
    }
  })
}

async function ouvrirTravailleur(uri) {
  const enfant = fork(fileURLToPath(import.meta.url),['--nettoyage-ipc'],{
    stdio:['ignore','ignore','ignore','ipc'], execArgv:[]
  })
  const demander = (action,valeur) => new Promise((ok,non) => {
    if (!enfant.connected) { non(new Error('PROPRIETAIRE_INDISPONIBLE')); return }
    const retirer = () => {
      enfant.off('message',reponse)
      enfant.off('disconnect',echec)
      enfant.off('error',echec)
    }
    function echec() { retirer(); non(new Error('PROPRIETAIRE_INDISPONIBLE')) }
    function reponse(message) {
      retirer()
      if (message?.ok) ok(message.resultat)
      else non(new Error(message?.statut))
    }
    enfant.once('message',reponse).once('disconnect',echec).once('error',echec)
    enfant.send({ action,valeur },erreur => { if (erreur) echec() })
  })
  try { await demander('ouvrir',uri) }
  catch (erreur) {
    if (enfant.connected) enfant.disconnect()
    throw erreur
  }
  return {
    nettoyer: inventaire => demander('nettoyer',inventaire),
    verifierApresFermeture: () => demander('verifier'),
    async fermer() {
      if (!enfant.connected) return
      try { await demander('fermer') }
      finally { if (enfant.connected) enfant.disconnect() }
    }
  }
}

async function principal() {
  const mode = process.argv.length === 3 ? process.argv[2] : null
  const journal = (...champs) => console.log('NEON_B AUTH',...champs)
  if (mode === '--nettoyage-ipc') {
    if (!process.send) throw new Error('MODE_IPC_REFUSE')
    await travailleur()
    return
  }
  await verifierEnvironnement()
  journal('INVENTAIRE','OK_HORS_RESEAU')
  if (mode === '--inventaire') return
  if (mode !== '--parcours-auth-neon-b') throw new Error('MODE_REFUSE')
  const variables = ['FR_NEON_B_AUTH_DIRECT','FR_NEON_B_AUTH_POOLER','FR_NEON_B_AUTH_MIGRATION']
  const [directe,pooler,migration] = variables.map(nom => process.env[nom])
  for (const nom of variables) delete process.env[nom]
  try {
    lireOptionsNeonB('service','direct',directe)
    lireOptionsNeonB('service','pooler',pooler)
    lireOptionsNeonB('migration','direct',migration)
  } catch {
    journal('PREFLIGHT_URI','URI_REFUSEE')
    process.exitCode = 1
    return
  }
  const resolution = createRequire(join(racine,'package.json'))
  const { PostgresJSDialect } = await import(pathToFileURL(resolution.resolve('kysely-postgres-js')).href)
  const { qualifierParcoursNeonB } = await import('./parcours-auth-neon-b.mjs')
  const resultat = await qualifierParcoursNeonB({
    directe,pooler,postgres:await chargerPostgres(),PostgresJSDialect,journal,
    ouvrirProprietaire:() => ouvrirTravailleur(migration)
  })
  journal('PASSAGE',resultat ? 'OK' : 'ARRET_NE_PAS_RELANCER')
  if (!resultat) process.exitCode = 1
}

await principal().catch(() => {
  console.error('NEON_B AUTH LANCEUR ECHEC_EXPURGE')
  process.exitCode = 1
})
