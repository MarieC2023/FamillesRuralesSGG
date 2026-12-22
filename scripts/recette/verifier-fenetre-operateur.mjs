import { open } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const operations = new Set(['preview', 'neon', 'blob', 'pdf', 'secours', 'restauration'])
const champsCible = ['vercel', 'neon', 'blob']
const champsVercel = ['projet', 'deploiement', 'hote', 'sha', 'protege']
const champsNeon = ['projet', 'branche', 'direct', 'pooler']
const champsBlob = ['store', 'prive']
const identifiant = /^[a-z0-9][a-z0-9_-]{1,79}$/i
const deploiement = /^dpl_[a-z0-9]{1,80}$/i
const hote = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/
const endpoint = /^ep-[a-z0-9-]+\.c-\d+\.eu-central-1\.aws\.neon\.tech$/
const date = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/
const sha = /^[a-f0-9]{40}$/

function erreur(code) {
  throw new Error(code)
}

function exigerChamps(obj, champs) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) ||
      Object.keys(obj).length !== champs.length || champs.some(champ => !Object.hasOwn(obj, champ))) {
    erreur('ATTESTATION_FORMAT_REFUSE')
  }
}

function validerCible(cible, absences = {}, production = false) {
  exigerChamps(cible, champsCible)
  const { vercel, neon, blob } = cible
  exigerChamps(vercel, champsVercel)
  if (!Object.hasOwn(absences, 'neon')) exigerChamps(neon, champsNeon)
  if (!Object.hasOwn(absences, 'blob')) exigerChamps(blob, champsBlob)
  const identifiants = [vercel.projet]
  if (!Object.hasOwn(absences, 'neon')) identifiants.push(neon.projet, neon.branche)
  if (!Object.hasOwn(absences, 'blob')) identifiants.push(blob.store)
  if (!identifiants.every(
    valeur => typeof valeur === 'string' && identifiant.test(valeur)
  ) || typeof vercel.deploiement !== 'string' || !deploiement.test(vercel.deploiement) || typeof vercel.hote !== 'string' || !hote.test(vercel.hote) ||
      typeof vercel.sha !== 'string' || !sha.test(vercel.sha) ||
      (!Object.hasOwn(absences, 'neon') && (typeof neon.direct !== 'string' || !endpoint.test(neon.direct) ||
        /-pooler\./.test(neon.direct) || (!(production && neon.pooler === null) &&
          (typeof neon.pooler !== 'string' || neon.pooler !== neon.direct.replace('.', '-pooler.'))))) ||
      typeof vercel.protege !== 'boolean' || (!Object.hasOwn(absences, 'blob') && typeof blob.prive !== 'boolean')) {
    erreur('ATTESTATION_FORMAT_REFUSE')
  }
}

function cibleIdentique(attendue, observee) {
  return champsVercel.every(champ => attendue.vercel[champ] === observee.vercel[champ]) &&
    champsNeon.every(champ => attendue.neon[champ] === observee.neon[champ]) &&
    champsBlob.every(champ => attendue.blob[champ] === observee.blob[champ])
}

function verifierAbsences(production, observation) {
  const absences = ['neon', 'blob'].filter(service => production[service]?.absent === true)
  exigerChamps(observation, absences)
  for (const service of absences) {
    exigerChamps(production[service], ['absent', 'preuveRef'])
    const accord = production[service].preuveRef
    const constat = observation[service]
    if (typeof accord !== 'string' || !identifiant.test(accord) || typeof constat !== 'string' ||
        !identifiant.test(constat) || accord === constat) erreur('ATTESTATION_FORMAT_REFUSE')
  }
  return observation
}

export function verifierFenetre(autorisation, observation, operation, instant = Date.now()) {
  exigerChamps(autorisation, ['operation', 'debut', 'fin', 'recette', 'production'])
  const champsObservation = ['environnement', 'cible']
  if (observation && Object.hasOwn(observation, 'absencesProduction')) champsObservation.push('absencesProduction')
  exigerChamps(observation, champsObservation)
  if (!operations.has(operation) || autorisation.operation !== operation ||
      observation.environnement !== 'preview') erreur('FENETRE_OPERATEUR_REFUSEE')
  const { debut, fin, recette, production } = autorisation
  if (typeof debut !== 'string' || typeof fin !== 'string' || !date.test(debut) || !date.test(fin) ||
      !Number.isFinite(instant) || !(Date.parse(debut) <= instant && instant < Date.parse(fin))) {
    erreur('FENETRE_OPERATEUR_REFUSEE')
  }
  validerCible(recette)
  exigerChamps(production, champsCible)
  const absences = verifierAbsences(production, observation.absencesProduction === undefined ? {} : observation.absencesProduction)
  validerCible(production, absences, true)
  validerCible(observation.cible)
  if (!recette.vercel.protege || !recette.vercel.hote.endsWith('.vercel.app') || !recette.blob.prive ||
      recette.vercel.deploiement === production.vercel.deploiement || recette.vercel.hote === production.vercel.hote ||
      recette.neon.projet === production.neon.projet || recette.neon.branche === production.neon.branche ||
      recette.neon.direct === production.neon.direct || recette.blob.store === production.blob.store) {
    erreur('ISOLATION_OPERATEUR_REFUSEE')
  }
  if (!cibleIdentique(recette, observation.cible)) erreur('CIBLE_OPERATEUR_DIVERGENTE')
  return { statut: 'CONCORDANCE_LOCALE', operation }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [operation, fichierAutorisation, fichierObservation, ...surplus] = process.argv.slice(2)
    if (!operations.has(operation) || !fichierAutorisation || !fichierObservation || surplus.length ||
        !fichierAutorisation.endsWith('.json') || !fichierObservation.endsWith('.json')) {
      erreur('USAGE_FENETRE_REFUSE')
    }
    const lire = async fichier => {
      const chemin = resolve(fichier)
      if (/^[\\/]{2}/.test(fichier) || /^[\\/]{2}/.test(chemin)) erreur('USAGE_FENETRE_REFUSE')
      const source = await open(chemin, 'r')
      try {
        if (!(await source.stat()).isFile()) erreur('USAGE_FENETRE_REFUSE')
        const tampon = Buffer.alloc(16_385)
        const { bytesRead } = await source.read(tampon)
        if (bytesRead >= tampon.length) erreur('USAGE_FENETRE_REFUSE')
        return JSON.parse(tampon.toString('utf8', 0, bytesRead).replace(/^\uFEFF/, ''))
      } finally {
        await source.close()
      }
    }
    const resultat = verifierFenetre(await lire(fichierAutorisation), await lire(fichierObservation), operation)
    console.log(JSON.stringify(resultat))
  } catch (echec) {
    console.error(/^(?:ATTESTATION_FORMAT_REFUSE|FENETRE_OPERATEUR_REFUSEE|ISOLATION_OPERATEUR_REFUSEE|CIBLE_OPERATEUR_DIVERGENTE|USAGE_FENETRE_REFUSE)$/.test(echec.message)
      ? echec.message : 'ATTESTATION_OPERATEUR_ILLISIBLE')
    process.exitCode = 1
  }
}
