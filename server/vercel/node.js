import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { MAX_CORPS_OCTETS, ROUTE_AUTH } from '../auth/limites.js'
import { lireCorpsNode } from './corps-auth-node.js'
import { EMPLACEMENTS, OCTETS_MAX } from '../documents/referentiel.js'

const alias = new Set(Object.values(EMPLACEMENTS))
const depotBinaire = /^\/api\/admin\/documents\/[a-f0-9-]{36}\/(?:fichier|composer-local)$/
const prefixeHistorique = '/api/__document-historique/'

function cadrage(headers) {
  const longueur = headers['content-length']
  const transfert = headers['transfer-encoding']
  if (transfert !== undefined) {
    if (longueur !== undefined) return 'CONTRADICTOIRE'
    return typeof transfert === 'string' && /^chunked$/i.test(transfert) ? 'SEGMENTE' : 'TRANSFERT_AUTRE'
  }
  if (longueur === undefined) return 'ABSENT'
  if (typeof longueur !== 'string' || !/^\d+$/.test(longueur)) return 'INVALIDE'
  return /^0+$/.test(longueur) ? 'ZERO' : 'POSITIF'
}

const etatFlux = req => ({
  complete: req.complete === true,
  readableEnded: req.readableEnded === true,
  destroyed: req.destroyed === true,
  aborted: req.aborted === true,
  readableDidRead: req.readableDidRead === true,
  disturbed: Readable.isDisturbed(req)
})

function adapterEvenementsNode(req) {
  let nettoyer
  let sourceDonnees
  return new ReadableStream({
    start(controleur) {
      const echec = () => {
        nettoyer()
        controleur.error(new Error('FLUX_HTTP_INCOMPLET'))
      }
      const terminer = () => {
        if (req.complete !== true || req.aborted) {
          echec()
          return
        }
        nettoyer()
        controleur.close()
      }
      const recevoir = bloc => {
        controleur.enqueue(bloc)
        if (controleur.desiredSize <= 0) sourceDonnees.pause()
      }
      nettoyer = () => {
        sourceDonnees.off('data', recevoir)
        sourceFin.off('end', terminer)
        sourceDonnees.off('error', echec)
        sourceDonnees.off('close', echec)
      }
      // Vercel peut enregistrer data/end sur le flux de relecture plutôt que sur req.
      req.pause()
      const sourceFin = req.on('end', terminer)
      sourceDonnees = req.on('data', recevoir)
      sourceDonnees.pause()
      sourceDonnees.on('error', echec)
      sourceDonnees.on('close', echec)
    },
    pull() { sourceDonnees.resume() },
    cancel() {
      nettoyer()
      sourceDonnees.destroy()
    }
  }, { highWaterMark: 0 })
}

export function creerEntreeNode({ origine, traiter, cheminInterne = '/api/index', observerCorps = false, signalerRefus = () => {} }) {
  return async (req, res) => {
    try {
      const chemin = req.url
      if (!origine || req.headers.host !== new URL(origine).host || !chemin?.startsWith('/') ||
          chemin.startsWith('//') || /[\\\r\n#]/.test(chemin) || /%(?:2f|5c|2e)/i.test(chemin.split('?')[0])) {
        signalerRefus(!origine ? 'ORIGINE_RUNTIME' : req.headers.host !== new URL(origine).host ? 'HOST_RUNTIME' : 'URL_ENTREE')
        res.writeHead(404, { 'cache-control': 'no-store' }).end()
        return
      }
      const url = new URL(chemin, origine)
      const chemins = url.searchParams.getAll('__peri_path')
      if (chemins.length || url.pathname === cheminInterne) {
        const [publicPath] = chemins
        const nomHistorique = url.pathname.startsWith('/docs/') ? url.pathname.slice('/docs/'.length) : null
        const aliasExact = nomHistorique !== null && alias.has(nomHistorique) &&
          publicPath === prefixeHistorique + nomHistorique
        if (chemins.length !== 1 || !/^\/api(?:\/[A-Za-z0-9._~-]+)*\/?$/.test(publicPath) ||
            publicPath.split('/').some(segment => segment === '.' || segment === '..') ||
            (url.pathname !== cheminInterne && url.pathname !== publicPath && !aliasExact) ||
            /^\/api\/(?:index|pdf-runtime)(?:\.js)?\/?$/i.test(publicPath)) {
          signalerRefus('REECRITURE')
          res.writeHead(404, { 'cache-control': 'no-store' }).end()
          return
        }
        url.pathname = publicPath
        url.searchParams.delete('__peri_path')
      }
      const reecrit = url.pathname.startsWith(prefixeHistorique)
      if (reecrit) {
        const nom = url.pathname.split('/').at(-1)
        if (!alias.has(nom) || url.pathname !== prefixeHistorique + nom) {
          res.writeHead(404, { 'cache-control': 'no-store' }).end()
          return
        }
        url.pathname = '/docs/' + nom
      }
      const methode = req.method
      const entetes = new Headers(req.headers)
      const observer = typeof observerCorps === 'function' ? observerCorps(url) : observerCorps
      const avant = observer ? etatFlux(req) : null
      const cadre = observer ? cadrage(req.headers) : null
      const auth = ROUTE_AUTH.test(url.pathname)
      const administration = url.pathname.startsWith('/api/admin/')
      const origineMutation = !observer && entetes.get('origin') === origine && entetes.get('sec-fetch-site') !== 'cross-site'
      const json = origineMutation && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(methode) && (auth || administration) &&
        /^application\/json(?:\s*;|$)/i.test(entetes.get('content-type') ?? '')
      // Stabiliser le JSON avant de passer au routeur, qui acquiert le verrou métier.
      const binaire = origineMutation && !json && methode === 'POST' && depotBinaire.test(url.pathname)
      const corpsNormalise = json ? await lireCorpsNode(req, auth ? MAX_CORPS_OCTETS : 2_010_000)
        : binaire ? await lireCorpsNode(req, OCTETS_MAX, { binaire: true }) : null
      if (corpsNormalise?.statut) {
        if (req.complete !== true) res.shouldKeepAlive = false
        res.writeHead(corpsNormalise.statut, { 'cache-control': 'no-store', 'content-type': 'application/json' })
          .end(JSON.stringify({ erreur: corpsNormalise.erreur }))
        return
      }
      const fluxRejoue = req.complete === true && !req.aborted && Readable.isDisturbed(req) &&
        Object.hasOwn(req, 'body') && Object.hasOwn(req, 'on')
      // Pour la qualification, le garde contrôle toujours l’état original du transport.
      const corps = corpsNormalise ?? (['GET', 'HEAD'].includes(methode) || avant?.disturbed
        ? {} : { body: (observer || fluxRejoue ? adapterEvenementsNode(req) : Readable.toWeb(req)), duplex: 'half' })
      const demande = new Request(url, { method: methode, headers: entetes, ...corps })
      const apres = observer ? etatFlux(req) : null
      const reponse = await traiter(demande, observer ? () => ({ cadre, avant, apres, auRefus: etatFlux(req) }) : undefined)
      for (const [cle, valeur] of reponse.headers) if (cle !== 'set-cookie') res.setHeader(cle, valeur)
      const cookies = reponse.headers.getSetCookie()
      if (cookies.length) res.setHeader('set-cookie', cookies)
      res.writeHead(reponse.status)
      if (!reponse.body || methode === 'HEAD') res.end()
      else await pipeline(Readable.fromWeb(reponse.body), res)
    } catch {
      if (!res.headersSent) res.writeHead(503, { 'cache-control': 'no-store' })
      res.end()
    }
  }
}
