import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import process from 'node:process'
import { validerCatalogue } from '../../server/documents/catalogue.js'

const empreinte = octets => createHash('sha256').update(octets).digest('hex')

async function lireDans(racine, chemin, taille) {
  const fichier = join(racine, chemin)
  const info = await lstat(fichier)
  const cible = await realpath(fichier)
  const emplacement = relative(racine, cible)
  if (!info.isFile() || !emplacement || emplacement.startsWith('..' + sep) || isAbsolute(emplacement) ||
      (taille !== undefined && info.size !== taille) || info.size > 60_000_000) {
    throw new Error('FICHIER_REPRISE_REFUSE')
  }
  const octets = await readFile(cible)
  if (octets.length !== info.size) throw new Error('FICHIER_REPRISE_MODIFIE')
  return octets
}

export async function ouvrirJeuCatalogue(repertoire) {
  const racine = await realpath(repertoire)
  const manifeste = await lireDans(racine, 'catalogue.json')
  if (manifeste.length > 4_000_000) throw new Error('CATALOGUE_TROP_VOLUMINEUX')
  const catalogue = validerCatalogue(JSON.parse(manifeste.toString('utf8')))
  if (catalogue.schemaVersion !== 3) throw new Error('SCHEMA_CATALOGUE_REFUSE')
  const lire = async fichier => {
    const octets = await lireDans(racine, fichier.pathname, fichier.sizeBytes)
    if (empreinte(octets) !== fichier.sha256) throw new Error('EMPREINTE_OBJET_DIVERGENTE')
    return octets
  }
  let octets = 0
  for (const fichier of Object.values(catalogue.files)) {
    await lire(fichier)
    octets += fichier.sizeBytes
  }
  return { catalogue, lire, preuve: { revision: catalogue.revision, objets: Object.keys(catalogue.files).length,
    octets, sha256Catalogue: empreinte(manifeste) } }
}

export async function restaurerCatalogueVierge(repertoire, stockage) {
  const { catalogue, lire, preuve } = await ouvrirJeuCatalogue(repertoire)
  if (await stockage.lireCatalogue({ origine: true })) throw new Error('CATALOGUE_CIBLE_DEJA_PRESENT')
  for (const fichier of Object.values(catalogue.files)) {
    const octets = await lire(fichier)
    let meta = await stockage.verifierDepot(fichier.pathname, fichier)
    if (!meta) {
      try { await stockage.deposerFichier(fichier.pathname, octets, fichier.mediaType) } catch (erreur) {
        if (erreur?.code !== 'ECRITURE_INCERTAINE') throw erreur
      }
      meta = await stockage.verifierDepot(fichier.pathname, fichier)
    }
    if (!meta || meta.sha256 !== fichier.sha256 || meta.sizeBytes !== fichier.sizeBytes) {
      throw new Error('OBJET_RESTAURE_NON_VERIFIE')
    }
    fichier.etag = meta.etag
  }
  await stockage.initialiserCatalogueLivre(validerCatalogue(catalogue))
  const confirme = (await stockage.lireCatalogue({ origine: true }))?.catalogue
  if (JSON.stringify(confirme) !== JSON.stringify(catalogue)) throw new Error('CATALOGUE_RESTAURE_NON_VERIFIE')
  return preuve
}

// La commande publique du script vérifie seulement les fichiers locaux.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3) throw new Error()
    const { preuve } = await ouvrirJeuCatalogue(process.argv[2])
    console.log(JSON.stringify(preuve))
  } catch {
    console.error('JEU_CATALOGUE_NON_VERIFIE')
    process.exitCode = 1
  }
}
