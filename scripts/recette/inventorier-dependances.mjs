import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const versionExacte = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const severites = new Set(['info', 'low', 'moderate', 'high', 'critical'])

function evolution(installee, proposee) {
  if (!proposee) return null
  const ancienne = versionExacte.exec(installee)
  const nouvelle = versionExacte.exec(proposee)
  if (!ancienne || !nouvelle) return 'a_verifier'
  for (const [indice, niveau] of [[1,'majeure'],[2,'mineure'],[3,'correctif']]) {
    const avant = Number(ancienne[indice])
    const apres = Number(nouvelle[indice])
    if (apres !== avant) return apres > avant ? niveau : 'a_verifier'
  }
  return 'aucune'
}

export function inventorierDependances(manifeste, verrou, releve = null) {
  if (!verrou?.packages || !Object.hasOwn(verrou.packages, '')) throw new Error('VERROU_DEPENDANCES_INVALIDE')
  const empreinteVerrou = createHash('sha256').update(JSON.stringify(verrou)).digest('hex')
  const date = releve?.empreinteVerrou === empreinteVerrou && typeof releve.date === 'string' && Number.isFinite(Date.parse(releve.date))
    ? new Date(releve.date).toISOString() : null
  const sources = ['dependencies','devDependencies']
  const directes = sources.flatMap(source => Object.keys(manifeste[source] ?? {}).sort().map(nom => {
    const paquet = verrou.packages['node_modules/' + nom]
    const version = paquet?.version ?? null
    const relevePaquet = date ? releve?.outdated?.[nom] : null
    const comparable = relevePaquet?.current === version
    const derniere = comparable && typeof relevePaquet.latest === 'string' ? relevePaquet.latest : null
    return { nom, version, perimetre:source === 'dependencies' ? 'application' : 'developpement',
      derniere, evolution:evolution(version, derniere) }
  }))
  const alertes = date ? releve.audit?.vulnerabilities : null
  const securite = alertes ? Object.entries(alertes).map(([nom, entree]) => ({
    nom, severite:severites.has(entree?.severity) ? entree.severity : 'a_verifier',
    direct:entree?.isDirect === true,
    production:Array.isArray(entree?.nodes) && entree.nodes.length > 0 &&
      entree.nodes.every(chemin => Object.hasOwn(verrou.packages, chemin))
      ? entree.nodes.some(chemin => verrou.packages[chemin].dev !== true) : null
  })).sort((a,b) => a.nom.localeCompare(b.nom)) : null
  return {
    versionVerrou:verrou.lockfileVersion, empreinteVerrou, paquetsVerrouilles:Object.keys(verrou.packages).length-1,
    directes, releveDate:date, securite, misesAJour:releve?.outdated && date ? 'releve_fourni' : 'non_verifiees'
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lireJson = async chemin => JSON.parse(await readFile(chemin,'utf8'))
  const manifeste = await lireJson(new URL('../../package.json', import.meta.url))
  const verrou = await lireJson(new URL('../../package-lock.json', import.meta.url))
  const releve = process.argv[2] ? await lireJson(resolve(process.argv[2])) : null
  console.log(JSON.stringify(inventorierDependances(manifeste, verrou, releve), null, 2))
}
