import { lstat, mkdtemp, realpath, rm } from 'node:fs/promises'
import { rmdirSync } from 'node:fs'
import { racineTemporaireQualification } from '../../scripts/recette/qualification-temporaire.mjs'
import { basename, dirname, join, relative } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

let campagne
async function creerCampagne() {
  const temporaire = await realpath(racineTemporaireQualification())
  const racine = await mkdtemp(join(temporaire, 'fr-campagne-navigateur-'))
  process.once('exit', () => {
    // Un dossier non vide est une preuve d’une interruption ou d’un verrou résiduel.
    try { rmdirSync(racine) } catch { /* Il sera examiné séparément. */ }
  })
  return racine
}

async function attendreFin(fin, delai) {
  const fenetre = new AbortController()
  try { return await Promise.race([fin, pause(delai, false, { signal: fenetre.signal })]) }
  finally { fenetre.abort() }
}

export async function profilNavigateur(t) {
  const racine = await (campagne ??= creerCampagne())
  const dossier = await mkdtemp(join(racine, 'profil-'))
  let enfant
  let socket
  let commande
  let fin
  t.after(async () => {
    if (socket?.readyState === 1 && commande) {
      // Demander au navigateur de fermer lui-même ses processus et ses fichiers.
      try { socket.send(JSON.stringify({ id: 2_000_000_000, method: commande, params: {} })) }
      catch { /* La fermeture forcée du seul enfant reste disponible. */ }
      await attendreFin(fin, 2000)
    }
    if (socket?.readyState === 1) socket.close()
    if (enfant?.pid && enfant.exitCode === null && enfant.signalCode === null) enfant.kill()
    if (fin && !await attendreFin(fin, 8000)) throw new Error('Arrêt navigateur non confirmé, profil conservé')
    enfant?.stdout?.destroy()
    enfant?.stderr?.destroy()
    // Ne jamais dépasser le profil exactement créé par cette instance de test.
    if (dirname(dossier) !== racine || !/^profil-[a-zA-Z0-9]+$/.test(basename(dossier)) ||
        relative(racine, await realpath(dossier)) !== basename(dossier) ||
        (await lstat(dossier)).isSymbolicLink() || (await lstat(racine)).isSymbolicLink()) {
      throw new Error('Identité du profil de test différente, profil conservé')
    }
    await rm(dossier, { recursive: true, maxRetries: 3, retryDelay: 200 })
  })
  return {
    dossier,
    suivreProcessus(processus) {
      enfant = processus
      fin = new Promise(resolve => {
        enfant.once('exit', () => resolve(true))
        enfant.once('error', () => resolve(!enfant.pid))
      })
    },
    suivreSocket(ws, fermeture) { socket = ws; commande = fermeture }
  }
}
