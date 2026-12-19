import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const objets = [
  ['pages-distinctes.pdf', 5001362, '643427d9d0fac0d42d1055d01bf31535e25b99c1a425b821f998219a3be11680'],
  ['page-4.webp', 60, 'dde7392cb93cc15cbb521099df57b1a01f248cf98a51a9c330902993cbd75cd7'],
  ['page-1.webp', 58, '9a98df19583d2ca68a0dbfc36a4a227f800cbc8763694de744114c8d7bc6cdbb'],
  ['page-3.webp', 60, '21476d833ddbc51e09c779242cefc3af50af7082f51be3afc885462ab13ccc90'],
  ['page-2.webp', 58, '8550a80ddf7cb7cabed8036ef7f765fef604d841020afbfde51c2c887e49a488'],
  ['annexe-synthetique.pdf', 358, 'f7a728fb0d39b4bccbc4c4c92dffea66a489ca40ecb81182c9af748c4c211623']
]

try {
  const [dossier, mode] = process.argv.slice(2)
  if (!dossier || mode !== undefined && mode !== '--multipage' || process.argv.length > 4) {
    throw new Error('ARGUMENTS_CORPUS_INVALIDES')
  }
  const ordre = mode === '--multipage' ? '4,1,3,2' : '4,1'
  const selection = mode === '--multipage' ? objets : objets.filter(([fichier]) => !/^page-[23]\.webp$/.test(fichier))
  let total = 0
  for (const [fichier, taille, empreinte] of selection) {
    const contenu = await readFile(resolve(dossier, fichier))
    if (contenu.length !== taille || createHash('sha256').update(contenu).digest('hex') !== empreinte) throw new Error('FIXTURE_MODIFIEE')
    total += taille
  }
  console.log('BLOB CORPUS OK_HORS_RESEAU objets=' + selection.length + ' octets=' + total + ' ordre=' + ordre)
} catch {
  console.error('BLOB CORPUS REFUS_EXPURGE')
  process.exitCode = 1
}
