import { lstatSync, mkdirSync, realpathSync, statfsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, resolve } from 'node:path'

const reserveMinimale = 5_000_000_000n

export function racineTemporaireQualification() {
  const cible = process.env.FR_QUALIFICATION_TEMP ||
    (process.platform === 'win32' ? 'D:/Caches/FamillesRurales/Temp' : realpathSync.native(tmpdir()))
  if (!isAbsolute(cible)) throw new Error('Dossier temporaire de qualification non absolu')
  const racine = resolve(cible)
  if (process.platform === 'win32' && !/^D:\\/i.test(racine)) {
    throw new Error('Dossier temporaire de qualification requis sur D:')
  }

  let existant = racine
  while (!lstatSiPresent(existant)) {
    const parent = resolve(existant, '..')
    if (parent === existant) throw new Error('Volume temporaire de qualification absent')
    existant = parent
  }
  verifierDossier(existant)
  const capacite = statfsSync(existant, { bigint: true })
  if (capacite.bavail * capacite.bsize < reserveMinimale) {
    throw new Error('Espace libre insuffisant pour la qualification (5 Go minimum)')
  }
  mkdirSync(racine, { recursive: true })
  verifierDossier(racine)
  return realpathSync.native(racine)
}

function lstatSiPresent(chemin) {
  try { return lstatSync(chemin) } catch (erreur) {
    if (erreur.code !== 'ENOENT') throw erreur
    return null
  }
}

function verifierDossier(chemin) {
  const info = lstatSync(chemin)
  const reel = realpathSync.native(chemin)
  const memeChemin = process.platform === 'win32'
    ? reel.toLowerCase() === chemin.toLowerCase()
    : reel === chemin
  if (!info.isDirectory() || info.isSymbolicLink() || !memeChemin) {
    throw new Error('Dossier temporaire redirigé ou invalide')
  }
}
