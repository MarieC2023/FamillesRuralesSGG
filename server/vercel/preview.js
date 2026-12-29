import { Buffer } from 'node:buffer'
import { creerOuvertureBlobFixture, ouvrirStockageBlob } from '../documents/adaptateur-blob.js'
import { monterDocuments } from '../documents/montage.js'
import { lireJournalComptes } from '../auth/journal.js'
import { creerGelPostgres } from './gel.js'
import { creerTransportTestMaintenance } from '../documents/transport-test-maintenance.js'
import { creerAutorisationCron } from '../documents/cron.js'
import { choisirCibleLivraison } from './cible-livraison.js'

const repondre = statut => new Response(null, { status: statut, headers: { 'cache-control': 'no-store' } })
const routeAuth = /^\/api\/(?:auth|admin\/comptes)(?:\/|$)/
const routePublique = /^\/(?:api\/documents(?:\/|$)|docs\/)/
const cron = '/api/maintenance/quotidienne'
const retourDepot = '/api/documents/retour-depot-direct'
const alertes = '/api/admin/notifications'
const routeComposition = /^\/api\/admin\/(?:documents\/[^/]+\/composer-local(?:\/[^/]+\/\d+)?|apercu-visuel|apercu-alias)$/
const ouvrirBlobFixture = creerOuvertureBlobFixture()
const lecture = methode => methode === 'GET' || methode === 'HEAD'

function evaluerOrigineCiblePreview(env, cible) {
  if (!cible) return { origine: null, refus: ['CIBLE_PREVIEW_ABSENTE'] }
  if (cible.livraison === true) {
    const courante = choisirCibleLivraison(env)
    return courante?.origine === cible.origine && courante.environnement === cible.environnement
      ? { origine: courante.origine, refus: [] } : { origine: null, refus: ['CIBLE_LIVRAISON_REFUSEE'] }
  }
  const refus = []
  const verifier = (nom, valide) => {
    if (!valide) refus.push(nom + (env[nom] === undefined || env[nom] === '' ? '_ABSENT' : '_REFUSE'))
  }

  verifier('APP_ENV', env.APP_ENV === 'recette')
  verifier('VERCEL_ENV', env.VERCEL_ENV === 'preview')
  if (!/^feature\/[a-z\d][a-z\d/-]*$/.test(cible.branche)) refus.push('BRANCHE_CIBLE_REFUSEE')
  verifier('VERCEL_GIT_COMMIT_REF', env.VERCEL_GIT_COMMIT_REF === cible.branche)
  const shaAttenduValide = /^[a-f0-9]{40}$/.test(env.FR_PREVIEW_SHA)
  verifier('FR_PREVIEW_SHA', shaAttenduValide)
  verifier('VERCEL_GIT_COMMIT_SHA', /^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA) &&
    (!shaAttenduValide || env.VERCEL_GIT_COMMIT_SHA === env.FR_PREVIEW_SHA))

  const plateforme = cible.identiteVercel
  if (!plateforme) {
    if (!/^https:\/\/[a-z\d-]+\.vercel\.app$/.test(cible.origine)) refus.push('ORIGINE_CIBLE_REFUSEE')
    return { origine: refus.length ? null : cible.origine, refus }
  }

  verifier('VERCEL_TARGET_ENV', env.VERCEL_TARGET_ENV === 'preview')
  verifier('VERCEL_PROJECT_ID', env.VERCEL_PROJECT_ID === plateforme.projet)
  verifier('VERCEL_GIT_PROVIDER', env.VERCEL_GIT_PROVIDER === 'github')
  verifier('VERCEL_GIT_REPO_OWNER', env.VERCEL_GIT_REPO_OWNER?.toLowerCase() === plateforme.proprietaire)
  verifier('VERCEL_GIT_REPO_SLUG', env.VERCEL_GIT_REPO_SLUG?.toLowerCase() === plateforme.depot)
  verifier('VERCEL_PROJECT_PRODUCTION_URL', env.VERCEL_PROJECT_PRODUCTION_URL === plateforme.production)
  const hote = env.VERCEL_BRANCH_URL
  const valide = typeof hote === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(hote) &&
    hote.includes('-git-') && ![plateforme.production, ...plateforme.exclusions].includes(hote)
  verifier('VERCEL_BRANCH_URL', valide)
  const origine = valide ? 'https://' + hote : null
  if (origine && env.BETTER_AUTH_URL !== undefined && env.BETTER_AUTH_URL !== origine) {
    verifier('BETTER_AUTH_URL', false)
  }
  return { origine: refus.length ? null : origine, refus }
}

export function originePreview(env, cible) {
  return env.VERCEL_REGION === 'fra1' ? evaluerOrigineCiblePreview(env, cible).origine : null
}

export function diagnostiquerBuildPreview(env, cible, configuration) {
  const regions = configuration?.regions
  const diagnostic = evaluerOrigineCiblePreview(env, cible)
  if (!Array.isArray(regions) || regions.length !== 1 || regions[0] !== 'fra1') {
    return { origine: null, refus: ['CONFIGURATION_REGIONS_REFUSEE', ...diagnostic.refus] }
  }
  return diagnostic
}

export function origineBuildPreview(env, cible, configuration) {
  return diagnostiquerBuildPreview(env, cible, configuration).origine
}


export function assemblerPreview({ env, cible, preparerAuth, ouvrirPoolGel, validerFichier, ouvrirPurge,
  depotsDirects, optimiserPortrait, ouvrirComposition, deposerPdfLocal, ouvrirBlob, horloge, portsMaintenance, lireEvenementsComptes, signalerConnexion }) {
  const origine = originePreview(env, cible)
  if (!origine) return () => repondre(404)
  const environnement = cible.environnement ?? 'recette'
  const revision = cible.sha ?? env.FR_PREVIEW_SHA
  const fixture = cible.fixtureBlob
  if (fixture !== undefined && fixture !== 'connectee' && fixture !== 'secours') return () => repondre(404)
  const blocageSecours = fixture === 'secours'
  const ouvrirPortBlob = ouvrirBlob ?? (fixture ? ouvrirBlobFixture : ouvrirStockageBlob)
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
      gel ??= creerGelPostgres({ pool: ouvrirPoolGel(), revision, deploiement: env.VERCEL_DEPLOYMENT_ID })
      return gel(travail, secours)
    } catch {
      return secours ? secours() : repondre(503)
    }
  }
  const ouvrirStockage = async () => {
    const port = await ouvrirPortBlob({
      environnement, storeId: env.FR_BLOB_STORE_ID,
      token: env[cible.variableJeton ?? 'BLOB_RECETTE_READ_WRITE_TOKEN']
    })
    if (fixture && port?.espaceBlobFixture !== true) throw new Error('CIBLE_BLOB_FIXTURE_REFUSEE')
    if (blocageSecours) {
      // Ne pas transmettre de capacité de mutation au lecteur de la seconde génération.
      return {
        modeCatalogue: 'lecture-seule',
        lireCatalogue: port.lireCatalogue,
        lireFichier: port.lireFichier,
        lirePlageFichier: port.lirePlageFichier
      }
    }
    return { ...port, modeCatalogue: 'v3' }
  }
  const options = {
    origine, ouvrirStockage, horloge, revisionDeployee: revision,
    identiteMaintenance: { environnement, deploiementId: env.VERCEL_DEPLOYMENT_ID },
    ouvrirPoolMaintenance: () => options.chargerAuth().pool,
    portsMaintenance: { ...portsMaintenance, ...(!cible.livraison && !fixture && environnement === 'recette' && creerTransportTestMaintenance(env)) },
    // Ce secret distinct sert à l’autorisation des opérations documentaires.
    cleSession: /^[a-f0-9]{64}$/.test(env.FR_DOCUMENT_SESSION_KEY) ? Buffer.from(env.FR_DOCUMENT_SESSION_KEY, 'hex') : undefined,
    chargerAuth: () => {
      if (!options.cleSession) throw new Error('CONFIGURATION_DOCUMENTAIRE_INCOMPLETE')
      const runtime = authentification().chargerRuntime()
      if (runtime?.config?.origine !== origine) throw new Error('ORIGINE_AUTH_REFUSEE')
      return runtime
    },
    lireEvenementsComptes: lireEvenementsComptes ?? (async () => lireJournalComptes(options.chargerAuth().pool)),
    optimiserPortrait,
    validerFichier: validerFichier ?? (() => { throw new Error('VALIDATEUR_NON_QUALIFIE') }),
    exigerVisuel: true,
  }
  const documents = blocageSecours ? null : monterDocuments({
    ...options, actualiserAlertesEnLecture: true, depotsDirects, ouvrirComposition, deposerPdfLocal,
    ...(!fixture && cible.cron === true && ouvrirPurge && { secretCron: env.CRON_SECRET, ouvrirPurge })
  })
  const secours = monterDocuments({ ...options, lectureSeule: true })
  const cronAutorise = creerAutorisationCron({ origine, secret: env.CRON_SECRET })
  return async request => {
    const url = new URL(request.url)
    if (url.origin !== origine) return repondre(404)
    const chemin = url.pathname
    if (blocageSecours) return routePublique.test(chemin) && lecture(request.method) ? secours(request) : repondre(404)
    if (chemin === cron) {
      // Le traitement existant contrôle son Bearer avant d’ouvrir ses ports.
      return !fixture && cible.cron === true && ouvrirPurge && cronAutorise(request)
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
    if (signalerConnexion && chemin === '/api/auth/sign-in/username' && request.method === 'POST') {
      signalerConnexion('AVANT_GEL')
      return admettre(() => {
        signalerConnexion('GEL_ADMIS')
        return authentifier()
      })
    }
    return admettre(estAuth ? authentifier : () => documents(request))
  }
}
