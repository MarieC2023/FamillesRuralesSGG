import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chargerPilotePreview } from '../../server/vercel/pilote-preview.js'

const attendus = { postgres: '4.3.0', kysely: '0.29.9', 'kysely-postgres-js': '5.1.0' }

export async function verifierPackagePreview() {
  const lire = async chemin => JSON.parse(await readFile(new URL('../../' + chemin, import.meta.url), 'utf8'))
  const { dependencies } = await lire('package.json')
  const { packages } = await lire('package-lock.json')
  for (const [nom, version] of Object.entries(attendus)) {
    const chemin = 'node_modules/' + nom
    if (dependencies[nom] !== version || packages[chemin]?.version !== version ||
        !packages[chemin]?.integrity?.startsWith('sha512-')) throw new Error('VERROU_PREVIEW_INVALIDE ' + nom)
    const installe = await lire(chemin + '/package.json').catch(() => null)
    if (installe?.version !== version) throw new Error('DEPENDANCE_PREVIEW_ABSENTE ' + nom + '@' + version)
  }
  await chargerPilotePreview()
  return attendus
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const versions = await verifierPackagePreview()
    console.log('PACKAGE_PREVIEW_OK', process.versions.node, JSON.stringify(versions))
  } catch (erreur) {
    const code = erreur.message
    console.error(/^(?:DEPENDANCE_PREVIEW_ABSENTE|VERROU_PREVIEW_INVALIDE) [\w@.-]+$/.test(code) ||
      ['NODE_PREVIEW_NON_QUALIFIE','PILOTE_POSTGRES_PREVIEW_INCOMPLET'].includes(code) ? code : 'PACKAGE_PREVIEW_REFUSE')
    process.exitCode = 1
  }
}
