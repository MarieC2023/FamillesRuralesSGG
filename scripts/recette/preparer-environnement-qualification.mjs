import { createHash } from 'node:crypto'
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const modules = {
  kysely: ['0.29.9', '453798a205d5067fc3491622b450bb7fc98ab23a132809bbe98d7659b88a9a49'],
  'kysely-postgres-js': ['5.1.0', '6e9d8f3d51e068b15f1d1b987fe3cacaa7175287ba869bd4f639e669a523c6a7'],
  postgres: ['4.3.0', '12ea397fb54df13ddf247a654ed88319145a4f92544b4251129f618aef0f982d'],
}
const empreinteVerrou = '87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2'
const empreintePilote = '95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3'

function exiger(condition, message) {
  if (!condition) throw new Error(message)
}

function listeFichiers(dossier, prefixe = '') {
  return readdirSync(dossier, { withFileTypes: true }).flatMap(entree => {
    const relatif = prefixe + entree.name
    if (entree.isDirectory()) return listeFichiers(join(dossier, entree.name), relatif + '/')
    exiger(entree.isFile(), 'Liens et objets speciaux interdits dans les modules historiques.')
    return [relatif]
  })
}

function verifierDossier(dossier) {
  const etat = lstatSync(dossier, { throwIfNoEntry: false })
  exiger(!etat || etat.isDirectory(), 'Dossier historique inattendu ou lien local.')
  return Boolean(etat)
}

function empreinteFichiers(dossier, fichiers) {
  const hash = createHash('sha256')
  for (const nom of fichiers) hash.update(nom + '\0').update(readFileSync(join(dossier, nom))).update('\0')
  return hash.digest('hex')
}

function verifierModule(dossier, nom) {
  exiger(verifierDossier(dossier), 'Module historique absent : ' + nom)
  const [version, empreinte] = modules[nom]
  exiger(empreinteFichiers(dossier, listeFichiers(dossier).sort()) === empreinte, 'Empreinte du module refusee : ' + nom)
  exiger(JSON.parse(readFileSync(join(dossier, 'package.json'), 'utf8')).version === version, 'Version refusee : ' + nom)
  if (nom === 'postgres') {
    const sources = ['package.json', ...readdirSync(join(dossier, 'src')).sort().map(fichier => 'src/' + fichier)]
    exiger(empreinteFichiers(dossier, sources) === empreintePilote, 'Empreinte du lanceur Neon B refusee.')
  }
}

const verrou = Buffer.from(readFileSync(new URL('./verrou-scram-historique.json', import.meta.url), 'utf8').replaceAll('\r\n', '\n'))
const sha = data => createHash('sha256').update(data).digest('hex')

try {
  exiger(sha(verrou) === empreinteVerrou, 'Verrou historique versionne divergent.')
  const source = fileURLToPath(new URL('../../node_modules/', import.meta.url))
  const prototype = join(tmpdir(), 'familles-rurales-prototypes-38c20f09')
  const racine = join(prototype, 'scram')
  const destination = join(racine, 'node_modules')
  const cheminVerrou = join(racine, 'package-lock.json')
  for (const dossier of [prototype, racine, destination]) verifierDossier(dossier)
  const etatVerrou = lstatSync(cheminVerrou, { throwIfNoEntry: false })
  if (etatVerrou) exiger(etatVerrou.isFile() && sha(readFileSync(cheminVerrou)) === empreinteVerrou, 'Verrou historique local divergent.')
  const manquants = []
  for (const nom of Object.keys(modules)) {
    const local = join(destination, nom)
    if (verifierDossier(local)) verifierModule(local, nom)
    else {
      verifierModule(join(source, nom), nom)
      manquants.push(nom)
    }
  }
  mkdirSync(destination, { recursive: true })
  if (!etatVerrou) writeFileSync(cheminVerrou, verrou, { flag: 'wx' })
  for (const nom of manquants) {
    // Valider la copie avant de la rendre visible au lanceur.
    const staging = mkdtempSync(join(destination, '.preparation-'))
    const copie = join(staging, nom)
    cpSync(join(source, nom), copie, { recursive: true, errorOnExist: true, force: false })
    verifierModule(copie, nom)
    const cible = join(destination, nom)
    exiger(!verifierDossier(cible), 'Preparation concurrente detectee : ' + nom)
    renameSync(copie, cible)
    verifierModule(cible, nom)
    // Seul le répertoire vide créé ci-dessus est retiré.
    rmdirSync(staging)
  }
  console.log('ENVIRONNEMENT_SCRAM_HISTORIQUE_CONFORME', [...Object.entries(modules)].map(([nom, [version]]) => nom + '@' + version).join(' '))
} catch (echec) {
  console.error('PREPARATION_SCRAM_REFUSEE', echec.message)
  process.exitCode = 1
}
