import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { choisirCiblePreview, cibleCapacitePdf, cibleQualification } from '../../server/vercel/cible-approuvee.js'
import { verifierPackagePreview } from './verifier-package-preview.mjs'
import equipeHistorique from '../../src/data/team.json' with { type: 'json' }
import { diagnostiquerBuildPreview } from '../../server/vercel/preview.js'

import { monterPaquetPreviewBlob } from './monter-paquet-preview-local.mjs'
import { choisirCibleLivraison } from '../../server/vercel/cible-livraison.js'

export function diagnostiquerPreparationPreview(env, configuration) {
  if (env.FR_LIVRAISON_MODE !== undefined) {
    return diagnostiquerBuildPreview(env, choisirCibleLivraison(env), configuration)
  }
  const modeCapacite = env.FR_PREVIEW_PDF_CAPACITY_ONLY
  if (modeCapacite !== undefined && (
    modeCapacite !== '1' || env.FR_PREVIEW_MODE !== 'qualification' ||
    env.FR_PREVIEW_PDF_PROFILE !== 'processus-v1' || env.FR_PREVIEW_HTTP_ONLY !== undefined
  )) {
    return { origine: null, refus: ['MODE_CAPACITE_PDF_REFUSE'] }
  }
  const cible = modeCapacite === '1' ? cibleCapacitePdf
    : env.FR_PREVIEW_MODE === 'qualification' ? cibleQualification : choisirCiblePreview(env)
  return diagnostiquerBuildPreview(env, cible, configuration)
}

export function originePreparationPreview(env, configuration) {
  return diagnostiquerPreparationPreview(env, configuration).origine
}

const portraitsHistoriques = new Set(equipeHistorique.map(fiche => fiche.image))

async function copierRessources(source, destination, chemin = '') {
  for (const entree of await readdir(source, { withFileTypes: true })) {
    if ((!chemin && entree.name.toLowerCase() === 'docs') ||
        (chemin === 'assets' && portraitsHistoriques.has(entree.name))) continue
    const origine = join(source, entree.name)
    const cible = join(destination, entree.name)
    if (entree.isDirectory()) {
      await mkdir(cible, { recursive: true })
      await copierRessources(origine, cible, chemin ? chemin + '/' + entree.name : entree.name)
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
  await copierRessources(publicDir, dist)
  await writeFile(entree, html.replace('</head>', '<meta name="catalogue-public" content="actif"></head>'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const configuration = JSON.parse(await readFile('vercel.json', 'utf8'))
  const { origine, refus } = diagnostiquerPreparationPreview(process.env, configuration)
  if (!origine) {
    throw new Error('ASSEMBLAGE_PREVIEW_NON_ATTESTE : ' + refus.join(', '))
  }
  await verifierPackagePreview()
  const cible = choisirCibleLivraison(process.env)
  if (cible || process.env.FR_PREVIEW_MODE === 'qualification') {
    await monterPaquetPreviewBlob(process.env, cible ?? undefined)
  }
  await compilerStatiquePreview()
}

export async function compilerStatiquePreview({ outDir = 'dist', configLoader, logLevel } = {}) {
  const { build } = await import('vite')
  await build({ configLoader, logLevel, define: { 'import.meta.env.VITE_FR_CATALOGUE_CONNECTE': 'true' },
    build: { copyPublicDir: false, emptyOutDir: true, outDir } })
  await finaliserStatiquePreview('public', outDir)
}
