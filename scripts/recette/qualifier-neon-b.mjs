import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { checkServerIdentity } from 'node:tls'
import { pathToFileURL } from 'node:url'

export const cibleNeonB = Object.freeze({
  projet:'familles-rurales-neon-b', idProjet:'odd-king-71032936', branche:'qualification',
  base:'neondb', versionMajeure:18, region:'aws-eu-central-1', offre:'Free',
  roleInitial:'neondb_owner', betterAuthNeon:false,
  direct:'ep-withered-pond-bg8a88d0.c-9.eu-central-1.aws.neon.tech',
  pooler:'ep-withered-pond-bg8a88d0-pooler.c-9.eu-central-1.aws.neon.tech'
})

const fichiers = new Map([
  ['db/propositions/neon-b-amorcage.sql','bde28132fbb25e6324e9476f8c1ab7a90bfcb22cebadcfd8ad5f67ba247d03e0'],
  ['db/migrations/001_app_auth.sql','f0a238ca2c18b068f64e4d180c0f47059a7d938838da2bc03e143209d4bd0028'],
  ['db/migrations/002_app_auth_integrite.sql','37bec08b1e604a4c11d4c3683de8f1ed28dbb02ed555888b6e7c4b042ebde758'],
  ['db/migrations/003_app_auth_securite.sql','f41ccbb703cc8027a914c55110fff8169892c6cbb4df959b65c03bfac8351e13'],
  ['db/controles/lot04_auth.sql','eaad862ccb5a21834d2e1fb5d9b74c67cd387f781f11538f7cefbb5eae7111a8'],
  ['db/controles/lot04_refus_service.sql','ed3b8d5f73e9556e403afc3c52f70caa8b409a00c64b8e0f6ecc41fb0a610f06'],
  ['db/propositions/neon-b-schemas-qualification.sql','2fbea0bc4bfc980298dfce1ab3de3f8e5ba7fddc84bde00c84d8b1f855fd7a2c'],
  ['db/migrations/004_preparations_documentaires.sql','e37227218d60db5f806d6653ac5c2d0917c3bcd8773f4fc1a19a0c4c7c41413e'],
  ['db/migrations/005_codes_activation.sql','68a5c29c7b501af86423bfd09e52968e992534f62f83358ccd28419f264711a8'],
  ['db/migrations/006_preuve_reauthentification.sql','42ed4457a62ea72423414ae3f555cf1a6f248b0ae47737678966ea4803f153e2'],
  ['db/migrations/007_alertes_techniques.sql','24a194a6899da915bb747e9d0b2d6bbfaf8d5af3e37db06152b940223db19b3d'],
  ['db/controles/qualification-neon-b.sql','af6ee3969efd5a472a63316715ecb1d935bbd008b7cd56b0d5d94d125c28cd52']
])

const accesParEtape = new Map([
  ['autorite',['neondb_owner',['direct']]],
  ['migration',['fr_recette_migration',['direct']]],
  ['service',['fr_recette_service',['direct','pooler']]],
  ['preparation',['fr_recette_preparation',['pooler']]],
  ['alertes',['fr_recette_alertes',['pooler']]]
])

class RefusNeonB extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new RefusNeonB(statut)
}

export function lireOptionsNeonB(etape, transport, saisie) {
  const definition = accesParEtape.get(etape)
  exiger(definition?.[1].includes(transport), 'TRANSPORT_INTERDIT')
  exiger(typeof saisie === 'string' && saisie.length > 0, 'URI_ABSENTE')
  const caractere = /[\s\p{Cc}\p{Cf}\p{Cs}]/u.exec(saisie)
  if (caractere) {
    const point = caractere[0].codePointAt(0).toString(16).toUpperCase().padStart(4,'0')
    const position = [...saisie.slice(0,caractere.index)].length + 1
    throw new RefusNeonB(`URI_CARACTERE_INTERDIT position=${position} unicode=U+${point}`)
  }
  exiger(saisie.startsWith('postgresql://') && !saisie.includes('#') && !/["']$/.test(saisie), 'URI_FORMAT_INVALIDE')
  let uri
  try { uri = new URL(saisie) } catch { throw new RefusNeonB('URI_FORMAT_INVALIDE') }
  exiger(uri.hostname === cibleNeonB[transport] && uri.pathname === '/' + cibleNeonB.base &&
    (!uri.port || uri.port === '5432'), 'CIBLE_NEON_B_REFUSEE')
  exiger(uri.username === definition[0] && uri.password, 'ROLE_OU_ACCES_INATTENDU')
  exiger(uri.searchParams.size === 2 && uri.searchParams.get('sslmode') === 'verify-full' &&
    uri.searchParams.get('channel_binding') === 'require', 'PARAMETRES_TLS_OU_PLUS_INATTENDUS')
  let password
  try { password = decodeURIComponent(uri.password) } catch { throw new RefusNeonB('ENCODAGE_ACCES_INVALIDE') }
  return {
    host:uri.hostname, port:5432, database:cibleNeonB.base, username:uri.username, password,
    ssl:{ rejectUnauthorized:true, servername:uri.hostname, minVersion:'TLSv1.2', checkServerIdentity },
    channel_binding:'require', require_auth:'scram-sha-256', prepare:false,
    connect_timeout:5, max:2, debug:false
  }
}

export async function verifierFichiersNeonB({ lire = chemin => readFile(new URL('../../' + chemin, import.meta.url), 'utf8') } = {}) {
  const verifications = []
  for (const [chemin, empreinte] of fichiers) {
    let source
    try { source = (await lire(chemin)).replace(/\r\n/g,'\n') }
    catch { throw new RefusNeonB('SQL_INDISPONIBLE ' + chemin) }
    exiger(createHash('sha256').update(source).digest('hex') === empreinte, 'EMPREINTE_SQL_INATTENDUE ' + chemin)
    verifications.push(chemin)
  }
  return verifications
}

export async function prevolNeonB({ etape, lireUri, journal = () => {}, verifier = verifierFichiersNeonB }) {
  let phase = 'INVENTAIRE'
  try {
    exiger(etape === 'inventaire' || accesParEtape.has(etape), 'ETAPE_INTERDITE')
    const verifies = await verifier()
    journal('INVENTAIRE', 'SQL_VERIFIES', String(verifies.length))
    if (etape !== 'inventaire') {
      for (const transport of accesParEtape.get(etape)[1]) {
        phase = transport.toUpperCase()
        lireOptionsNeonB(etape, transport, lireUri(transport))
        journal(phase, 'PREFLIGHT_URI', 'OK')
      }
    }
    journal('LOCAL', 'PREFLIGHT', 'TERMINE_SANS_CONNEXION')
    return true
  } catch (erreur) {
    journal(phase, 'REFUS', erreur instanceof RefusNeonB ? erreur.message : 'ERREUR_LOCALE')
    return false
  }
}

// Ce point d'entrée de préparation ne dispose d'aucune commande de connexion ou de DDL.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ok = await prevolNeonB({
    etape:process.argv.length === 4 && process.argv[2] === '--prevol-local' ? process.argv[3] : null,
    lireUri:transport => process.env['FR_NEON_B_' + transport.toUpperCase()],
    journal:(...champs) => console.log('NEON_B', ...champs)
  })
  if (!ok) process.exitCode = 1
}
