import { readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ouvrirQualificationPdf } from './qualifier-rendu-pdf-windows.mjs'

const racine = join(tmpdir(),'familles-rurales-prototypes-38c20f09')
const requirePrototype = createRequire(join(racine,'fichiers','package.json'))
const { default:sharp } = await import(pathToFileURL(requirePrototype.resolve('sharp')))
sharp.cache(false)

const [fichier,dossier] = process.argv.slice(2)
if (!fichier || !dossier || !(await stat(dossier)).isDirectory() || (await stat(fichier)).size > 16_000_000) {
  throw Error('Entrée et dossier local de mesures requis')
}
const ouvrir = await ouvrirQualificationPdf()
const preuve = await ouvrir(await readFile(fichier))
for (const page of preuve.derives) {
  const origine = await sharp(page.octets).toColourspace('srgb').ensureAlpha().raw().toBuffer()
  for (const [label, largeur, options] of [
    ['reference',page.largeur,null], ['effort-six',page.largeur,{lossless:true, exact:true, effort:6}],
    ['qualite-92',page.largeur,{quality:92, effort:5}],
    ['reduit-sans-perte',Math.round(page.largeur*0.8),{lossless:true,exact:true,effort:5}],
    ['miniature-sans-perte',Math.min(page.largeur,600),{lossless:true,exact:true,effort:5}]
  ]) {
    const debut = performance.now()
    const encodage = options ? await sharp(page.octets).resize({width:largeur}).webp(options).toBuffer() : page.octets
    let differences = null
    if (largeur === page.largeur) {
      const pixels = await sharp(encodage).toColourspace('srgb').ensureAlpha().raw().toBuffer()
      differences = 0
      for (let i=0;i<origine.length;i++) if (origine[i] !== pixels[i]) differences++
    }
    await writeFile(join(dossier,'page-'+page.numero+'-'+label+'.webp'),encodage,{flag:'wx'})
    console.log(JSON.stringify({ page:page.numero,label,largeur,octets:encodage.length,
      differences, millisecondes:Math.round(performance.now()-debut), picNodeOctets:process.resourceUsage().maxRSS*1024 }))
  }
}
