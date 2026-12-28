import process from 'node:process'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { verifierEnveloppePdf } from '../../server/vercel/enveloppe-pdf.js'

const fixtures = Object.freeze({
  court: { fichier: 'annexe-synthetique.pdf' },
  distinct: { fichier: 'pages-distinctes.pdf' },
  volume: { fichier: 'programme-synthetique-152.pdf' },
  duree: { fichier: 'pages-distinctes.pdf', essai: 'temps' }
})
const script = fileURLToPath(new URL('./qualifier-pdf-linux.mjs', import.meta.url))

const lanceurBorne = fileURLToPath(new URL('./borner-processus-pdf.py', import.meta.url))

export async function lancerMesure({ dossier, fichier, essai, bornerProcessus = false, verifierCodecs = false, enveloppeVercel = false, confirmerFin = () => {} }) {
  if (enveloppeVercel) {
    if (!bornerProcessus) throw new Error('ISOLATION_MEMOIRE_REQUISE')
    await verifierEnveloppePdf()
  }
  const args = [script, resolve(dossier, 'fixtures', fichier)]
  if (essai) args.push(essai)
  args.push('--fixture-preview')
  if (verifierCodecs) args.push('--codecs-preview')
  if (bornerProcessus) args.push('--processus-bornes')
  if (enveloppeVercel) args.push('--enveloppe-vercel')
  const espace = bornerProcessus ? await mkdtemp(join(tmpdir(), 'fr-mesure-pdf-job-')) : undefined
  let groupeArrete = false
  try {
    return await executerMesure(dossier, args, essai, bornerProcessus, espace, () => { groupeArrete = true })
  } finally {
    if (espace && groupeArrete) {
      await rm(espace, { recursive: true, force: true })
      confirmerFin()
    }
  }
}

function executerMesure(dossier, args, essai, bornerProcessus, espace, confirmerArret) {
  return new Promise((ok, non) => {
    const [executable, parametres] = bornerProcessus
      ? ['/usr/bin/python3', ['-I', '-B', lanceurBorne, String(process.pid), 'node', process.execPath, '--jitless', '--max-old-space-size=96', '--max-semi-space-size=4', '--v8-pool-size=1', ...args]]
      : [process.execPath, args]
    const enfant = spawn(executable, parametres, { detached: bornerProcessus, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: resolve(dossier, 'bin'), LD_LIBRARY_PATH: resolve(dossier, 'lib'),
        FONTCONFIG_PATH: resolve(dossier, 'etc', 'fonts'), LC_ALL: 'C',
        UV_THREADPOOL_SIZE: '1', MALLOC_ARENA_MAX: '2', ...(espace ? { TMPDIR: espace } : {}) } })
    let sortie = ''
    let diagnostic = ''
    let interrompu = false
    const arreter = () => {
      if (!bornerProcessus || !enfant.pid) {
        enfant.kill('SIGKILL')
        return
      }
      try { process.kill(-enfant.pid, 'SIGKILL') } catch (erreur) {
        if (erreur.code !== 'ESRCH') enfant.kill('SIGKILL')
      }
    }
    const delai = setTimeout(() => {
      interrompu = true
      arreter()
    }, 54_000)
    enfant.stdout.setEncoding('utf8')
    enfant.stdout.on('data', bloc => {
      if (interrompu) return
      sortie += bloc
      if (sortie.length > 8192) {
        interrompu = true
        arreter()
      }
    })
    enfant.stderr.setEncoding('utf8')
    enfant.stderr.on('data', bloc => { diagnostic = (diagnostic + bloc).slice(-256) })
    enfant.once('error', () => {
      clearTimeout(delai)
      if (!enfant.pid) confirmerArret()
      non(new Error('MESURE_INDISPONIBLE'))
    })
    enfant.once('close', code => {
      clearTimeout(delai)
      if (bornerProcessus && enfant.pid) {
        try {
          process.kill(-enfant.pid, 'SIGKILL')
          interrompu = true
        } catch (erreur) {
          if (erreur.code === 'ESRCH') confirmerArret()
          else interrompu = true
        }
      }
      const motif = diagnostic.trim().split(/\r?\n/).at(-1)
      if (!interrompu && code === 1 && essai === 'temps' && motif === 'BUDGET_DUREE') {
        return ok({ arret: 'BUDGET_DUREE' })
      }
      if (interrompu || code !== 0) {
        const cause = !interrompu && /^[A-Z_]{1,63}$/.test(motif) ? motif : 'MESURE_INCOMPLETE'
        return non(new Error(cause))
      }
      try { ok(JSON.parse(sortie)) } catch { non(new Error('MESURE_INCOMPLETE')) }
    })
  })
}

export function creerRouteMesurePdfPreview({ origine, sha, ouverture, fermeture, dossier, verifierArtefact,
  environnement = process.env, horloge = Date.now, mesurer = lancerMesure, plafondPic = 512 * 1024 * 1024 }) {
  const origineVercel = new URL(origine)
  if (origineVercel.origin !== origine || origineVercel.protocol !== 'https:' ||
      !origineVercel.hostname.endsWith('.vercel.app') || !/^[0-9a-f]{40}$/.test(sha) ||
      !Number.isSafeInteger(ouverture) || !Number.isSafeInteger(fermeture) ||
      fermeture <= ouverture || fermeture - ouverture > 30 * 60_000 || typeof verifierArtefact !== 'function') {
    throw new Error('CONFIGURATION_PREVIEW_REFUSEE')
  }
  let occupee = false
  const controles = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
  const repondre = (status, statut, mesures) => Response.json({ statut, ...(mesures && { mesures }) }, { status, headers: controles })

  return async request => {
    const url = new URL(request.url)
    const fixture = /^\/api\/mesurer-pdf\/(court|distinct|volume|duree)$/.exec(url.pathname)
    if (environnement.VERCEL_ENV !== 'preview' || environnement.VERCEL_GIT_COMMIT_SHA !== sha ||
        environnement.VERCEL_REGION !== 'fra1' || url.origin !== origine || !fixture || url.search ||
        horloge() < ouverture || horloge() >= fermeture) return repondre(404, 'INTROUVABLE')
    if (request.method !== 'POST') return repondre(405, 'METHODE_REFUSEE')
    if (request.headers.get('origin') !== origine || request.headers.get('sec-fetch-site') !== 'same-origin' ||
        request.body !== null) return repondre(403, 'REQUETE_REFUSEE')
    if (occupee) return repondre(409, 'MESURE_EN_COURS')
    occupee = true
    try {
      await verifierArtefact(dossier)
      const mesures = await mesurer({ dossier, ...fixtures[fixture[1]] })
      if (fixture[1] === 'duree' && mesures?.arret === 'BUDGET_DUREE') return repondre(422, 'BUDGET_DUREE')
      if (!Number.isSafeInteger(mesures?.picCgroupOctets) || mesures.picCgroupOctets <= 0 ||
          mesures.picCgroupOctets > plafondPic) return repondre(503, 'PIC_AGREGE_NON_ATTESTE')
      return repondre(200, 'MESURE_OK', mesures)
    } catch (erreur) {
      if (erreur?.message === 'ADMISSION_PDF_REFUSEE') return repondre(409, 'ADMISSION_PDF_REFUSEE')
      return repondre(503, erreur?.message === 'ISOLATION_MEMOIRE_REQUISE'
        ? 'ISOLATION_MEMOIRE_REQUISE' : 'MESURE_ECHOUEE')
    }
    finally { occupee = false }
  }
}
