import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { compilerStatiquePreview } from './marquer-preview.mjs'
import { ouvrirQualificationPdf } from '../documents/qualifier-rendu-pdf-windows.mjs'
import { ouvrirOptimiseurPortraitLocal } from '../documents/portraits-equipe-locaux.mjs'
import { initialiserEquipeSurCatalogueExistant, lancerCandidatPostgresLocal } from '../../tests/integration/candidat-postgres-local.mjs'

const racineTemporaire = resolve(tmpdir())
let instantane
async function retirerInstantane() {
  if (instantane && dirname(instantane) === racineTemporaire) await rm(instantane, { recursive: true, force: true })
}

async function lirePreuveRestaurationLocale() {
  const repertoire = process.env.LOCALAPPDATA
  const fichier = process.env.FR_PREUVE_RESTAURATION_LOCALE ?? (repertoire &&
    join(repertoire, 'FamillesRurales-Sauvegardes', 'attestation-restauration-locale.json'))
  if (!fichier) return null
  try { return JSON.parse(await readFile(fichier, 'utf8')) }
  catch { return null }
}

try {
  if (process.argv[2] === '--prevol-outils-locaux') {
    const qualification = await ouvrirQualificationPdf()
    const preuve = await lirePreuveRestaurationLocale()
    console.log(JSON.stringify({ pdf: qualification.versionsLocales, attestationLocaleLisible: !!preuve }))
    process.exit(0)
  }
  if (process.env.FR_PREPARATIONS_PG_PORT !== '59002') throw new Error('PORT_POSTGRES_HORS_CANDIDAT')
  if (process.argv[2] === '--initialiser-equipe') {
    if (process.env.FR_CANDIDAT_INITIALISATION_EQUIPE !== 'operateur-local') throw new Error('OPERATION_NON_ATTESTEE')
    const cree = await initialiserEquipeSurCatalogueExistant({ recetteManuelle: true })
    console.log(cree ? 'EQUIPE_HISTORIQUE_INITIALISEE' : 'EQUIPE_DEJA_INITIALISEE')
    process.exit(0)
  }
  instantane = await mkdtemp(join(racineTemporaire, 'fr-candidat-statique-'))
  await compilerStatiquePreview({ outDir: instantane, configLoader: 'runner', logLevel: 'error' })
  const secoursPublic = process.argv[2] === '--secours-public'
  const baseExistante = secoursPublic || process.argv[2] === '--recette-existante'
  const qualifier = secoursPublic ? null : await ouvrirQualificationPdf().catch(erreur => {
    const code = /^[A-Z0-9_]{3,80}$/.test(erreur.code ?? '') ? erreur.code : 'INITIALISATION_PDF_IMPOSSIBLE'
    console.warn('CANDIDAT COMPOSITION OUTIL_NON_PRET', code)
    return null
  })
  const optimiserPortrait = secoursPublic ? undefined : await ouvrirOptimiseurPortraitLocal().catch(() => undefined)
  const portsMaintenance = { lirePreuvesSauvegardes: async () => ({ restaurationLocale: await lirePreuveRestaurationLocale() }) }
  const serveur = await lancerCandidatPostgresLocal({ portsMaintenance, port: 4188, recetteManuelle: true, persistant: true, secoursPublic, baseExistante, qualifier, optimiserPortrait, racineStatique: instantane })
  console.log(secoursPublic ? 'CANDIDAT SECOURS PUBLIC PRET' : 'CANDIDAT PRET', serveur.origine)
  console.log('CANDIDAT PORTRAITS', optimiserPortrait ? 'OPTIMISEUR_LOCAL' : 'OUTIL_LOCAL_INDISPONIBLE')
  console.log('CANDIDAT COMPOSITION', qualifier ? 'VALIDATEURS_LOCAUX' : 'OUTILS_LOCAUX_INDISPONIBLES')
  const arreter = () => {
    void serveur.fermer().then(retirerInstantane).then(() => process.exit(0), () => process.exit(1))
  }
  process.once('SIGINT', arreter)
  process.once('SIGTERM', arreter)
} catch (erreur) {
  await retirerInstantane().catch(() => {})
  const cause = [erreur.code, erreur.message].find(valeur => /^[A-Z0-9_]{3,80}$/.test(valeur ?? '')) ?? erreur.name
  const point = erreur.stack?.split('\n').find(ligne => ligne.includes('FamillesRurales-candidat-consolide'))?.match(/[\\/]([^\\/]+:\d+:\d+)\)?$/)?.[1]
  console.error('CANDIDAT DEMARRAGE_REFUSE', cause, point ?? '')
  process.exitCode = 1
}
