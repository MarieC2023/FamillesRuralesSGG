import assert from 'node:assert/strict'
import { lstat, readFile, readdir, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const carte = /\.map(?:\.gz|\.br)?$/i
const texte = /\.(?:[cm]?js|css|html)$/i
const declaration = /(?:\/\/|\/\*)[#@]\s*sourceMappingURL\s*=|<!--\s*[#@]\s*sourceMappingURL\s*=/u

export async function verifierSourcemapsFunctions(racineFunctions) {
  const racine = await realpath(racineFunctions)
  const visites = new Set()
  const preuve = { fonctions: 0, fichiers: 0, sourcesTextuelles: 0, cartes: 0, directives: 0 }

  async function examiner(chemin) {
    const absolu = await realpath(chemin)
    if (carte.test(chemin) || carte.test(absolu)) preuve.cartes++
    const interieur = relative(racine, absolu)
    assert(!isAbsolute(interieur) && interieur !== '..' && !interieur.startsWith('..' + sep), 'LIEN_FUNCTION_HORS_ARBRE')
    if (visites.has(absolu)) return
    visites.add(absolu)
    const infos = await lstat(absolu)
    if (infos.isDirectory()) {
      for (const nom of await readdir(absolu)) await examiner(resolve(absolu, nom))
      return
    }
    assert(infos.isFile(), 'TYPE_FICHIER_FUNCTION_INATTENDU')
    preuve.fichiers++
    if (texte.test(chemin) || texte.test(absolu)) {
      preuve.sourcesTextuelles++
      if (declaration.test(await readFile(absolu, 'utf8'))) preuve.directives++
    }
  }

  async function trouverFonctions(dossier) {
    for (const entree of await readdir(dossier, { withFileTypes: true })) {
      const chemin = resolve(dossier, entree.name)
      if (entree.name.endsWith('.func')) {
        const cible = await realpath(chemin)
        const interieur = relative(racine, cible)
        assert(interieur && interieur !== '..' && !interieur.startsWith('..' + sep) &&
          !isAbsolute(interieur), 'LIEN_FUNCTION_HORS_ARBRE')
        assert((await lstat(resolve(cible, '.vc-config.json'))).isFile(), 'CONFIG_FUNCTION_INATTENDUE')
        preuve.fonctions++
        await examiner(chemin)
      } else if (entree.isDirectory()) {
        await trouverFonctions(chemin)
      }
    }
  }

  await trouverFonctions(racine)
  assert(preuve.fonctions > 0 && preuve.sourcesTextuelles > 0, 'ARTEFACT_FUNCTION_VIDE')
  return preuve
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const preuve = await verifierSourcemapsFunctions(process.argv[2] ?? '.vercel/output/functions')
  console.log(JSON.stringify(preuve))
  if (preuve.cartes || preuve.directives) process.exitCode = 1
}
