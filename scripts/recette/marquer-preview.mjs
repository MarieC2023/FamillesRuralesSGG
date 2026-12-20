import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cibleApprouvee } from '../../server/vercel/cible-approuvee.js'
import { verifierPackagePreview } from './verifier-package-preview.mjs'
import { originePreview } from '../../server/vercel/preview.js'

async function copierRessources(source, destination, ignorerDocs = false) {
  for (const entree of await readdir(source, { withFileTypes: true })) {
    if (ignorerDocs && entree.name.toLowerCase() === 'docs') continue
    const origine = join(source, entree.name)
    const cible = join(destination, entree.name)
    if (entree.isDirectory()) {
      await mkdir(cible, { recursive: true })
      await copierRessources(origine, cible)
    } else {
      if (!entree.isFile() || /\.pdf$/i.test(entree.name)) throw new Error('RESSOURCE_STATIQUE_PREVIEW_REFUSEE')
      await copyFile(origine, cible, constants.COPYFILE_EXCL)
    }
  }
}

export async function finaliserStatiquePreview(publicDir, dist) {
  const entree = join(dist, 'index.html')
  const html = await readFile(entree, 'utf8')
  if (!html.includes('</head>') || html.includes('name="catalogue-public"')) throw new Error('ENTREE_PREVIEW_INATTENDUE')
  if ((await readdir(dist)).some(nom => nom.toLowerCase() === 'docs')) throw new Error('PDF_STATIQUES_PREVIEW_INTERDITS')
  await copierRessources(publicDir, dist, true)
  await writeFile(entree, html.replace('</head>', '<meta name="catalogue-public" content="actif"></head>'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!originePreview(process.env, cibleApprouvee)) {
    throw new Error('ASSEMBLAGE_PREVIEW_NON_ATTESTE')
  }
  await verifierPackagePreview()
  const { build } = await import('vite')
  await build({ build: { copyPublicDir: false, emptyOutDir: true } })
  await finaliserStatiquePreview('public', 'dist')
}
