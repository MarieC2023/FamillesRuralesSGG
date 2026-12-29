import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readdir, readlink, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, resolve, sep } from 'node:path'

const requis = ['bin/qpdf', 'bin/pdfinfo', 'bin/pdftocairo', 'bin/cwebp',
  'fixtures/annexe-synthetique.pdf', 'fixtures/pages-distinctes.pdf', 'fixtures/programme-synthetique-152.pdf']

async function inventaire(dossier, parent = '') {
  const contenu = await readdir(resolve(dossier, parent), { withFileTypes: true })
  const fichiers = []
  for (const entree of contenu) {
    const chemin = parent + entree.name
    if (entree.isDirectory()) fichiers.push(...await inventaire(dossier, chemin + '/'))
    else fichiers.push(chemin)
  }
  return fichiers
}

export async function verifierArtefactPdfVercel(dossier, manifeste, plafondOctets) {
  const racine = await realpath(dossier)
  if (!Array.isArray(manifeste) || !Number.isSafeInteger(plafondOctets) || plafondOctets <= 0) throw new Error('MANIFESTE_REFUSE')
  const noms = new Map()
  for (const entree of manifeste) {
    if (!/^[\w.+-]+(?:\/[\w.+-]+)*$/.test(entree?.chemin) ||
        entree.chemin.split('/').some(partie => partie === '.' || partie === '..') || noms.has(entree.chemin)) {
      throw new Error('MANIFESTE_REFUSE')
    }
    noms.set(entree.chemin, entree)
  }
  const physique = await inventaire(racine)
  if (physique.length !== noms.size || physique.some(chemin => !noms.has(chemin)) ||
      requis.some(chemin => !noms.has(chemin)) || !physique.some(chemin => chemin.startsWith('notices/'))) {
    throw new Error('INVENTAIRE_REFUSE')
  }
  let total = 0
  for (const [chemin, entree] of noms) {
    const fichier = resolve(racine, chemin)
    const stat = await lstat(fichier)
    if (stat.isSymbolicLink()) {
      const lien = await readlink(fichier)
      const resolution = await realpath(fichier)
      if (lien !== entree.lien || isAbsolute(lien) || !resolution.startsWith(racine + sep) ||
          !resolve(dirname(fichier), lien).startsWith(racine + sep) || !(await lstat(resolution)).isFile()) {
        throw new Error('LIEN_REFUSE')
      }
      continue
    }
    if (!stat.isFile() || entree.lien !== undefined || stat.size !== entree.octets) throw new Error('TAILLE_REFUSEE')
    total += stat.size
    if (total > plafondOctets) throw new Error('BUDGET_ARTEFACT')
    const hash = createHash('sha256')
    for await (const bloc of createReadStream(fichier)) hash.update(bloc)
    if (hash.digest('hex') !== entree.sha256) throw new Error('EMPREINTE_REFUSEE')
  }
  return { fichiers: physique.length, octets: total }
}
