import { cibleQualification } from './cible-approuvee.js'
import { STORES_BLOB_APPROUVES } from '../documents/stores-blob-approuves.js'

export const brancheLivraisonRecette = 'feature/finalisation-integree-20261229'
const neonDirect = /^ep-[a-z\d-]+\.c-\d+\.eu-central-1\.aws\.neon\.tech$/
const identite = cibleQualification.identiteVercel
const blocageQualification = ['FR_PREVIEW_MODE', 'FR_PREVIEW_SHA', 'FR_PREVIEW_HTTP_ONLY',
  'FR_PREVIEW_PDF_PROFILE', 'FR_PREVIEW_PDF_CAPACITY_ONLY', 'CRON_SECRET', 'RESEND_API_KEY',
  'FR_MAINTENANCE_RESEND_KEY', 'FR_MAINTENANCE_MAIL_TEST']

export function choisirCibleLivraison(env) {
  if (env.FR_LIVRAISON_MODE !== 'integree' || blocageQualification.some(nom => env[nom] !== undefined)) return null
  const sha = env.FR_LIVRAISON_SHA
  if (!/^[a-f0-9]{40}$/.test(sha ?? '') || env.VERCEL_GIT_COMMIT_SHA !== sha ||
      env.VERCEL_PROJECT_ID !== identite.projet || env.VERCEL_TARGET_ENV !== env.VERCEL_ENV ||
      env.VERCEL_GIT_PROVIDER !== 'github' || env.VERCEL_GIT_REPO_OWNER?.toLowerCase() !== identite.proprietaire ||
      env.VERCEL_GIT_REPO_SLUG?.toLowerCase() !== identite.depot ||
      env.VERCEL_PROJECT_PRODUCTION_URL !== identite.production || env.VERCEL_BLOB_RETRIES !== '0') return null

  if (env.APP_ENV === 'recette' && env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === brancheLivraisonRecette) {
    const hote = env.VERCEL_BRANCH_URL
    if (!/^[a-z0-9][a-z0-9-]{0,62}\.vercel\.app$/.test(hote ?? '') ||
        !hote.includes('-git-') || [identite.production, ...identite.exclusions].includes(hote) ||
        env.FR_BLOB_STORE_ID !== STORES_BLOB_APPROUVES.recette ||
        env.BLOB_PRODUCTION_READ_WRITE_TOKEN !== undefined) return null
    const origine = 'https://' + hote
    if (env.BETTER_AUTH_URL !== undefined && env.BETTER_AUTH_URL !== origine) return null
    return {
      livraison: true, environnement: 'recette', origine, sha, neon: cibleQualification.neon,
      identiteVercel: identite, storeId: STORES_BLOB_APPROUVES.recette,
      prefixe: 'qualification/livraison-20261229/', variableJeton: 'BLOB_RECETTE_READ_WRITE_TOKEN'
    }
  }

  if (env.APP_ENV !== 'production' || env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main' ||
      env.BETTER_AUTH_URL !== 'https://' + identite.production ||
      env.BLOB_RECETTE_READ_WRITE_TOKEN !== undefined || env.FR_PREVIEW_QUALIFICATION_PUBLIC_KEY !== undefined) return null
  // Ces références non secrètes sont à attester par l'opératrice avant configuration.
  const direct = env.FR_PRODUCTION_NEON_DIRECT
  const storeId = env.FR_PRODUCTION_BLOB_STORE_ID
  if (!neonDirect.test(direct ?? '') || direct.includes('-pooler.') || direct === cibleQualification.neon.direct ||
      !/^store_[A-Za-z0-9]{8,}$/.test(storeId ?? '') || env.FR_BLOB_STORE_ID !== storeId ||
      Object.values(STORES_BLOB_APPROUVES).some(id => id.toLowerCase() === storeId.toLowerCase())) return null
  return {
    livraison: true, environnement: 'production', origine: env.BETTER_AUTH_URL, sha,
    identiteVercel: identite, neon: { direct, pooler: direct.replace('.', '-pooler.') },
    storeId, prefixe: '', variableJeton: 'BLOB_PRODUCTION_READ_WRITE_TOKEN'
  }
}
