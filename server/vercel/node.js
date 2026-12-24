import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { EMPLACEMENTS } from '../documents/referentiel.js'

const alias = new Set(Object.values(EMPLACEMENTS))

export function creerEntreeNode({ origine, traiter, signalerRefus = () => {} }) {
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
      if (chemins.length || url.pathname === '/api/index') {
        const [publicPath] = chemins
        if (chemins.length !== 1 || !/^\/api(?:\/[A-Za-z0-9._~-]+)*\/?$/.test(publicPath) ||
            publicPath.split('/').some(segment => segment === '.' || segment === '..') ||
            (url.pathname !== '/api/index' && url.pathname !== publicPath) ||
            /^\/api\/index(?:\.js)?\/?$/i.test(publicPath)) {
          signalerRefus('REECRITURE')
          res.writeHead(404, { 'cache-control': 'no-store' }).end()
          return
        }
        url.pathname = publicPath
        url.searchParams.delete('__peri_path')
      }
      const reecrit = url.pathname.startsWith('/api/__document-historique/')
      if (reecrit) {
        const nom = url.pathname.split('/').at(-1)
        if (!alias.has(nom) || url.pathname !== '/api/__document-historique/' + nom) {
          res.writeHead(404, { 'cache-control': 'no-store' }).end()
          return
        }
        url.pathname = '/docs/' + nom
      }
      const methode = req.method
      const entetes = new Headers(req.headers)
      const corps = ['GET', 'HEAD'].includes(methode) ? {} : { body: Readable.toWeb(req), duplex: 'half' }
      const reponse = await traiter(new Request(url, { method: methode, headers: entetes, ...corps }))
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
