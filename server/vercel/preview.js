import { Buffer } from 'node:buffer'
import { ouvrirStockageBlob } from '../documents/adaptateur-blob.js'
import { monterDocuments } from '../documents/montage.js'
import { lireJournalComptes } from '../auth/journal.js'
import { creerGelPostgres } from './gel.js'
import { creerTransportTestMaintenance } from '../documents/transport-test-maintenance.js'
import { creerAutorisationCron } from '../documents/cron.js'

const repondre = statut => new Response(null, { status: statut, headers: { 'cache-control': 'no-store' } })
const routeAuth = /^\/api\/(?:auth|admin\/comptes)(?:\/|$)/
const routePublique = /^\/(?:api\/documents(?:\/|$)|docs\/)/
const cron = '/api/maintenance/quotidienne'
const retourDepot = '/api/documents/retour-depot-direct'
const alertes = '/api/admin/notifications'
const routeComposition = /^\/api\/admin\/(?:documents\/[^/]+\/composer-local(?:\/[^/]+\/\d+)?|apercu-visuel|apercu-alias)$/
const lecture = methode => methode === 'GET' || methode === 'HEAD'

function origineCiblePreview(env, cible) {
  if (!cible || env.APP_ENV !== 'recette' || env.VERCEL_ENV !== 'preview' ||
      !/^feature\/[a-z\d][a-z\d/-]*$/.test(cible.branche) ||
      env.VERCEL_GIT_COMMIT_REF !== cible.branche ||
      !/^[a-f0-9]{40}$/.test(env.FR_PREVIEW_SHA) || env.VERCEL_GIT_COMMIT_SHA !== env.FR_PREVIEW_SHA) return null
  const plateforme = cible.identiteVercel
  if (!plateforme) return /^https:\/\/[a-z\d-]+\.vercel\.app$/.test(cible.origine) ? cible.origine : null
  const hote = env.VERCEL_BRANCH_URL
  if (env.VERCEL_TARGET_ENV !== 'preview' || env.VERCEL_PROJECT_ID !== plateforme.projet ||
      env.VERCEL_GIT_PROVIDER !== 'github' ||
      env.VERCEL_GIT_REPO_OWNER?.toLowerCase() !== plateforme.proprietaire ||
      env.VERCEL_GIT_REPO_SLUG?.toLowerCase() !== plateforme.depot ||
      env.VERCEL_PROJECT_PRODUCTION_URL !== plateforme.production ||
      typeof hote !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(hote) ||
      !hote.includes('-git-') || [plateforme.production, ...plateforme.exclusions].includes(hote)) return null
  const origine = 'https://' + hote
  if (env.BETTER_AUTH_URL !== undefined && env.BETTER_AUTH_URL !== origine) return null
  return origine
}

export function originePreview(env, cible) {
  return env.VERCEL_REGION === 'fra1' ? origineCiblePreview(env, cible) : null
}

export function origineBuildPreview(env, cible, configuration) {
  const regions = configuration?.regions
  return Array.isArray(regions) && regions.length === 1 && regions[0] === 'fra1'
    ? origineCiblePreview(env, cible) : null
}

export function assemblerPreview({ env, cible, preparerAuth, ouvrirPoolGel, validerFichier, ouvrirPurge,
  depotsDirects, optimiserPortrait, ouvrirComposition, deposerPdfLocal, ouvrirBlob = ouvrirStockageBlob, horloge, portsMaintenance }) {
  const origine = originePreview(env, cible)
  if (!origine) return () => repondre(404)
  let auth
  let gel
  const authentification = () => {
    auth ??= preparerAuth?.()
    if (typeof auth?.traiter !== 'function' || typeof auth.chargerRuntime !== 'function') {
      throw new Error('RUNTIME_AUTH_INDISPONIBLE')
    }
    return auth
  }
  const admettre = (travail, secours) => {
    try {
      gel ??= creerGelPostgres({ pool: ouvrirPoolGel(), revision: env.FR_PREVIEW_SHA, deploiement: env.VERCEL_DEPLOYMENT_ID })
      return gel(travail, secours)
    } catch {
      return secours ? secours() : repondre(503)
    }
  }
  const ouvrirStockage = async () => {
    const port = await ouvrirBlob({
      environnement: 'recette', storeId: env.FR_BLOB_STORE_ID, token: env.BLOB_RECETTE_READ_WRITE_TOKEN
    })
    return { ...port, modeCatalogue: 'v3' }
  }
  const options = {
    origine, ouvrirStockage, horloge, revisionDeployee: env.FR_PREVIEW_SHA,
    identiteMaintenance: { environnement: 'recette', deploiementId: env.VERCEL_DEPLOYMENT_ID },
    ouvrirPoolMaintenance: () => options.chargerAuth().pool,
    portsMaintenance: { ...portsMaintenance, ...creerTransportTestMaintenance(env) },
    // Ce secret distinct sert à l’autorisation des opérations documentaires.
    cleSession: /^[a-f0-9]{64}$/.test(env.FR_DOCUMENT_SESSION_KEY) ? Buffer.from(env.FR_DOCUMENT_SESSION_KEY, 'hex') : undefined,
    chargerAuth: () => {
      if (!options.cleSession) throw new Error('CONFIGURATION_DOCUMENTAIRE_INCOMPLETE')
      const runtime = authentification().chargerRuntime()
      if (runtime?.config?.origine !== origine) throw new Error('ORIGINE_AUTH_REFUSEE')
      return runtime
    },
    lireEvenementsComptes: async () => lireJournalComptes(options.chargerAuth().pool),
    optimiserPortrait,
    validerFichier: validerFichier ?? (() => { throw new Error('VALIDATEUR_NON_QUALIFIE') }),
    exigerVisuel: true,
  }
  const documents = monterDocuments({ ...options, actualiserAlertesEnLecture: true, depotsDirects, ouvrirComposition, deposerPdfLocal,
    ...(cible.cron === true && ouvrirPurge && { secretCron: env.CRON_SECRET, ouvrirPurge }) })
  const secours = monterDocuments({ ...options, lectureSeule: true })
  const cronAutorise = creerAutorisationCron({ origine, secret: env.CRON_SECRET })
  return async request => {
    const url = new URL(request.url)
    if (url.origin !== origine) return repondre(404)
    const chemin = url.pathname
    if (chemin === cron) {
      // Le traitement existant contrôle son Bearer avant d’ouvrir ses ports.
      return cible.cron === true && ouvrirPurge && cronAutorise(request)
        ? admettre(() => documents(request)) : repondre(404)
    }
    if (chemin === retourDepot) {
      return depotsDirects?.notifications === true && request.method === 'POST'
        ? admettre(() => documents(request)) : repondre(404)
    }
    if (routePublique.test(chemin)) return lecture(request.method) ? secours(request) : repondre(405)

    const authentifier = () => {
      try { return authentification().traiter(request) } catch { return repondre(503) }
    }
    const estAuth = routeAuth.test(chemin)
    if (!estAuth && !chemin.startsWith('/api/admin/')) return repondre(404)
    if (request.method === 'GET' && (chemin === alertes || (ouvrirComposition && routeComposition.test(chemin)))) {
      return admettre(() => documents(request), () => secours(request))
    }
    if (lecture(request.method)) return estAuth ? authentifier() : secours(request)
    if (request.headers.get('origin') !== origine || request.headers.get('sec-fetch-site') === 'cross-site') return repondre(403)
    return admettre(estAuth ? authentifier : () => documents(request))
  }
}
