import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const types = Object.freeze({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' })

export function creerHoteDocumentaire({ routes, racine, auth, cataloguePublic = false, compositionLocale = false, secoursPublic = false }) {
  const dist = resolve(racine)
  return createServer(async (entrant, sortant) => {
    try {
      if (!entrant.url?.startsWith('/') || entrant.url.startsWith('//')) return sortant.writeHead(400).end()
      const autorite = '127.0.0.1:' + entrant.socket.localPort
      if (entrant.headers.host !== autorite) return sortant.writeHead(404).end()
      const origine = 'http://' + autorite
      const url = new URL(entrant.url, origine)
      if (url.origin !== origine) return sortant.writeHead(400).end()
      const chemin = decodeURIComponent(url.pathname)
      if (/[\\%\u0000-\u001f]/u.test(chemin)) return sortant.writeHead(404).end()
      const protege = /^\/(?:api|docs)(?:\/|$)/i.test(chemin)
      if (secoursPublic) {
        sortant.setHeader('Cache-Control', 'no-store')
        sortant.setHeader('X-Content-Type-Options', 'nosniff')
        if (!['GET', 'HEAD'].includes(entrant.method)) {
          return sortant.writeHead(503, { 'Content-Type': 'application/json' }).end('{"erreur":"ECRITURES_SUSPENDUES"}')
        }
        if (/^\/administration(?:\/|$)/i.test(chemin)) {
          const message = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Espace de gestion temporairement indisponible</title></head><body><main><h1>Espace de gestion temporairement indisponible</h1><p>Le site reste consultable pendant cette intervention.</p><a href="/">Retour au site public</a></main></body></html>'
          return sortant.writeHead(503, { 'Content-Type': types['.html'] }).end(entrant.method === 'HEAD' ? undefined : message)
        }
        if (protege && !/^\/(?:api\/documents|docs)(?:\/|$)/.test(chemin)) return sortant.writeHead(403).end()
      }
      if (protege) {
        if (chemin !== url.pathname) return sortant.writeHead(404).end()
        const options = { method: entrant.method, headers: entrant.headers }
        if (!['GET', 'HEAD'].includes(entrant.method)) Object.assign(options, { body: Readable.toWeb(entrant), duplex: 'half' })
        const requete = new Request(url, options)
        const traiter = auth && /^\/api\/(?:auth|admin\/comptes)(?:\/|$)/.test(chemin) ? auth : routes
        const reponse = await traiter(requete)
        for (const [cle, valeur] of reponse.headers) if (cle !== 'set-cookie') sortant.setHeader(cle, valeur)
        const cookies = reponse.headers.getSetCookie()
        if (cookies.length) sortant.setHeader('Set-Cookie', cookies)
        sortant.writeHead(reponse.status)
        if (!reponse.body || entrant.method === 'HEAD') return sortant.end()
        await pipeline(Readable.fromWeb(reponse.body), sortant)
        return
      }
      if (!['GET', 'HEAD'].includes(entrant.method)) return sortant.writeHead(405).end()
      const ressource = /^\/(?:assets\/[A-Za-z0-9._/-]+|robots\.txt|sitemap\.xml|favicon\.ico)$/.test(chemin)
      if (!ressource && extname(chemin)) return sortant.writeHead(404).end()
      const fichier = resolve(dist, ressource ? chemin.slice(1) : 'index.html')
      if (!fichier.startsWith(dist + sep)) return sortant.writeHead(404).end()
      const type = types[extname(fichier)]
      if (!type) return sortant.writeHead(404).end()
      const entree = await stat(fichier).catch(() => null)
      if (!entree?.isFile()) return sortant.writeHead(404).end()
      if ((cataloguePublic || compositionLocale) && fichier === resolve(dist, 'index.html')) {
        const source = await readFile(fichier, 'utf8')
        const html = source.replace('</head>', (cataloguePublic && !source.includes('name="catalogue-public"') ? '<meta name="catalogue-public" content="actif">' : '') +
          (compositionLocale ? '<meta name="composition-locale" content="active">' : '') + '</head>')
        sortant.writeHead(200, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(html), 'X-Content-Type-Options': 'nosniff' })
        return sortant.end(entrant.method === 'HEAD' ? undefined : html)
      }
      sortant.writeHead(200, { 'Content-Type': type, 'Content-Length': entree.size, 'X-Content-Type-Options': 'nosniff' })
      if (entrant.method === 'HEAD') return sortant.end()
      await pipeline(createReadStream(fichier), sortant)
    } catch (echec) {
      if (!sortant.headersSent) sortant.writeHead(echec instanceof URIError ? 400 : 503)
      sortant.end()
    }
  })
}
