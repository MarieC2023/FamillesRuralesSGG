import { createHash } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const empreinte = octets => createHash('sha256').update(octets).digest('hex')

async function inventaire(racine, relatif = '') {
  const contenu = []
  for (const nom of (await readdir(join(racine, relatif))).sort()) {
    const chemin = relatif ? relatif + '/' + nom : nom
    const cible = join(racine, chemin)
    const type = await lstat(cible)
    if (type.isDirectory()) contenu.push(...await inventaire(racine, chemin))
    else if (type.isFile()) {
      const octets = await readFile(cible)
      contenu.push({ chemin, octets: octets.length, sha256: empreinte(octets) })
    } else throw new Error('Entrée non régulière dans l’artefact')
  }
  return contenu
}

const [repertoire, revision, ...surplus] = process.argv.slice(2)
try {
  if (!repertoire || !/^[a-f0-9]{40}$/.test(revision ?? '') || surplus.length) {
    throw new Error('Usage : node scripts/recette/empreinte-livraison.mjs DIST SHA_GIT_COMPLET')
  }
  const racine = resolve(repertoire)
  if (!(await lstat(racine)).isDirectory()) throw new Error('Répertoire d’artefact invalide')
  const fichiers = await inventaire(racine)
  if (!fichiers.some(fichier => fichier.chemin === 'index.html')) throw new Error('Artefact public incomplet')
  const verrou = await readFile('package-lock.json')
  console.log(JSON.stringify({ revision, node: process.version, verrou: empreinte(verrou),
    artefact: empreinte(JSON.stringify(fichiers)), fichiers }, null, 2))
} catch (erreur) {
  console.error(erreur.message)
  process.exitCode = 1
}
