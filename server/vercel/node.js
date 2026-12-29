import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { EMPLACEMENTS } from '../documents/referentiel.js'

const alias = new Set(Object.values(EMPLACEMENTS))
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

function adapterLectureQualification(req) {
  let nettoyer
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
        if (controleur.desiredSize <= 0) req.pause()
      }
      nettoyer = () => {
        req.off('data', recevoir)
        req.off('end', terminer)
        req.off('error', echec)
        req.off('close', echec)
      }
      req.pause()
      req.on('end', terminer)
      req.on('error', echec)
      req.on('close', echec)
      req.on('data', recevoir)
    },
    pull() { req.resume() },
    cancel() {
      nettoyer()
      req.destroy()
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
      // Un flux déjà lu ne peut pas être remis à Request. Le garde refuse cet état après le ticket.
      const corps = ['GET', 'HEAD'].includes(methode) || avant?.disturbed
        ? {} : { body: (observer ? adapterLectureQualification(req) : Readable.toWeb(req)), duplex: 'half' }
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
