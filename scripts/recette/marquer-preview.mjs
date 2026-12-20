import { cp, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cibleApprouvee, portsApprouves } from '../../server/vercel/cible-approuvee.js'
import { originePreview } from '../../server/vercel/preview.js'

export async function finaliserStatiquePreview(publicDir, dist) {
  const entree = join(dist, 'index.html')
  const html = await readFile(entree, 'utf8')
  if (!html.includes('</head>') || html.includes('name="catalogue-public"')) throw new Error('ENTREE_PREVIEW_INATTENDUE')
  if ((await readdir(dist)).some(nom => nom.toLowerCase() === 'docs')) throw new Error('PDF_STATIQUES_PREVIEW_INTERDITS')
  for (const nom of await readdir(publicDir)) {
    if (nom.toLowerCase() !== 'docs') await cp(join(publicDir, nom), join(dist, nom), { recursive: true, force: false, errorOnExist: true })
  }
  await writeFile(entree, html.replace('</head>', '<meta name="catalogue-public" content="actif"></head>'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!originePreview(process.env, cibleApprouvee) ||
      typeof portsApprouves.preparerAuth !== 'function' || typeof portsApprouves.ouvrirPoolGel !== 'function') {
    throw new Error('ASSEMBLAGE_PREVIEW_NON_ATTESTE')
  }
  const { build } = await import('vite')
  await build({ build: { copyPublicDir: false, emptyOutDir: true } })
  await finaliserStatiquePreview('public', 'dist')
}
