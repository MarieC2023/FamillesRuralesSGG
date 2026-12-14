import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { ouvrirQualificationPdf } from '../documents/qualifier-rendu-pdf-windows.mjs'
import { lancerCandidatPostgresLocal } from '../../tests/integration/candidat-postgres-local.mjs'

const racineTemporaire = resolve(tmpdir())
let instantane
async function retirerInstantane() {
  if (instantane && dirname(instantane) === racineTemporaire) await rm(instantane, { recursive: true, force: true })
}

try {
  if (process.env.FR_PREPARATIONS_PG_PORT !== '59002') throw new Error('PORT_POSTGRES_HORS_CANDIDAT')
  instantane = await mkdtemp(join(racineTemporaire, 'fr-candidat-statique-'))
  await cp('dist', instantane, { recursive: true })
  const qualifier = await ouvrirQualificationPdf().catch(() => null)
  const serveur = await lancerCandidatPostgresLocal({ port: 4188, persistant: true, qualifier, racineStatique: instantane })
  console.log('CANDIDAT PRET', serveur.origine)
  console.log('CANDIDAT COMPOSITION', qualifier ? 'VALIDATEURS_LOCAUX' : 'OUTILS_LOCAUX_INDISPONIBLES')
  const arreter = () => {
    void serveur.fermer().then(retirerInstantane).then(() => process.exit(0), () => process.exit(1))
  }
  process.once('SIGINT', arreter)
  process.once('SIGTERM', arreter)
} catch {
  await retirerInstantane().catch(() => {})
  console.error('CANDIDAT DEMARRAGE_REFUSE')
  process.exitCode = 1
}
