import { env } from 'node:process'

export class ErreurSonde extends Error {}

export function verifier(condition, code) {
  if (!condition) throw new ErreurSonde(code)
}

// Les déploiements de recette restent protégés par Vercel Authentication.
export function sondeRecette(executer) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== 'develop' ||
        env.APP_ENV !== 'recette') {
      return res.status(404).json({ statut: 'INTROUVABLE' })
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ statut: 'METHODE_REFUSEE' })
    }

    const host = env.VERCEL_BRANCH_URL
    if (!host || req.headers.origin !== `https://${host}` || req.headers.host !== host) {
      return res.status(403).json({ statut: 'ORIGINE_REFUSEE' })
    }
    if (env.VERCEL_REGION !== 'fra1') {
      return res.status(503).json({ statut: 'REGION_INATTENDUE' })
    }

    try {
      return res.status(200).json({ statut: 'OK', region: env.VERCEL_REGION, ...await executer() })
    } catch (error) {
      const statut = error instanceof ErreurSonde ? error.message : 'SONDE_ECHOUEE'
      return res.status(503).json({ statut })
    }
  }
}
