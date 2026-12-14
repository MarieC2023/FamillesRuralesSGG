import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const objets = [
  ['pages-distinctes.pdf', 5001362, '643427d9d0fac0d42d1055d01bf31535e25b99c1a425b821f998219a3be11680'],
  ['page-4.webp', 60, 'dde7392cb93cc15cbb521099df57b1a01f248cf98a51a9c330902993cbd75cd7'],
  ['page-1.webp', 58, '9a98df19583d2ca68a0dbfc36a4a227f800cbc8763694de744114c8d7bc6cdbb'],
  ['annexe-synthetique.pdf', 358, 'f7a728fb0d39b4bccbc4c4c92dffea66a489ca40ecb81182c9af748c4c211623']
]

try {
  if (process.argv.length !== 3) throw new Error('DOSSIER_REQUIS')
  let total = 0
  for (const [fichier, taille, empreinte] of objets) {
    const contenu = await readFile(resolve(process.argv[2], fichier))
    if (contenu.length !== taille || createHash('sha256').update(contenu).digest('hex') !== empreinte) throw new Error('FIXTURE_MODIFIEE')
    total += taille
  }
  console.log('BLOB CORPUS OK_HORS_RESEAU objets=' + objets.length + ' octets=' + total + ' ordre=4,1')
} catch {
  console.error('BLOB CORPUS REFUS_EXPURGE')
  process.exitCode = 1
}
