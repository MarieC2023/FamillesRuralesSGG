import { createHash } from 'node:crypto'
import { open } from 'node:fs/promises'

const fixtures = new Map([
  [358,'f7a728fb0d39b4bccbc4c4c92dffea66a489ca40ecb81182c9af748c4c211623'],
  [5_001_362,'643427d9d0fac0d42d1055d01bf31535e25b99c1a425b821f998219a3be11680'],
  [15_200_000,'d8a34270abe7e943c10ae0eb4501a559f7c695ff9e30f4e2c6fe797be46ffdf8']
])

export async function verifierFixturePdfPreview(fichier) {
  const fichierOuvert = await open(fichier,'r')
  try {
    const stat = await fichierOuvert.stat()
    const tailleAttendue = stat.size
    const empreinteAttendue = fixtures.get(tailleAttendue)
    if (!stat.isFile() || !empreinteAttendue) throw new Error('FIXTURE_PREVIEW_REFUSEE')
    const hash = createHash('sha256')
    let taille = 0
    // Lire au plus un octet de plus, même si le fichier local est modifié pendant le prévol.
    for await (const bloc of fichierOuvert.createReadStream({ end:tailleAttendue, autoClose:false })) {
      taille += bloc.length
      hash.update(bloc)
    }
    if (taille !== tailleAttendue || hash.digest('hex') !== empreinteAttendue) {
      throw new Error('FIXTURE_PREVIEW_REFUSEE')
    }
  } finally { await fichierOuvert.close() }
}
