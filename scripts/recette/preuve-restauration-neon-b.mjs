import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { cibleNeonB } from './qualifier-neon-b.mjs'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const hexa = /^[0-9a-f]{64}$/

export const lectureRestauration = `
SELECT
  EXISTS (SELECT 1 FROM app_auth.profil_securite p JOIN app_auth."user" u ON p.user_id = u.id
    WHERE p.user_id = $1::uuid AND u.username = 'fixture_restauration_reprise'
      AND p.role = 'MANAGER' AND p.etat = 'desactive' AND p.revision_acces = $2::integer) AS desactivation,
  NOT EXISTS (SELECT 1 FROM app_auth.session WHERE "userId" = $1::uuid) AS sessions_absentes,
  NOT EXISTS (SELECT 1 FROM app_auth.defi_totp WHERE user_id = $1::uuid) AS defis_absents,
  EXISTS (SELECT 1 FROM app_alertes.remise WHERE id = $3 AND destinataire = 'fixture_restauration'
    AND remis_le IS NOT NULL AND tentative = 1 AND resultat = 'remis' AND bail IS NULL) AS alerte_remise,
  (SELECT revision FROM app_preparation.dossier WHERE acteur = $1::uuid AND portee = $4
    AND document_id = $5::uuid AND version_document = 1) AS revision_dossier
`

export function verifierCibleRestauration(attestation, hote) {
  if (attestation?.projet !== cibleNeonB.idProjet || typeof attestation.brancheId !== 'string' ||
      !/^br-[a-z0-9-]+$/.test(attestation.brancheId) || attestation.brancheSource !== cibleNeonB.branche ||
      !/^ep-[a-z0-9-]+\.c-\d+\.eu-central-1\.aws\.neon\.tech$/.test(hote) ||
      /-pooler\./.test(hote) || hote !== attestation.hoteDirect || hote === cibleNeonB.direct ||
      hote === 'ep-dark-cell-bhdd8mor.c-10.eu-central-1.aws.neon.tech' || attestation.hoteSource !== cibleNeonB.direct) {
    throw new Error('CIBLE_RESTAURATION_REFUSEE')
  }
}

export function parametresFixtureRestauration({ acteur, revisionAcces, remise, portee, document }) {
  if (!uuid.test(acteur) || !Number.isInteger(revisionAcces) || revisionAcces < 1 ||
      !hexa.test(remise) || !hexa.test(portee) || !uuid.test(document)) throw new Error('FIXTURE_RESTAURATION_REFUSEE')
  return [acteur, revisionAcces, remise, portee, document]
}

export function verifierPreuvesRestauration({ t0, t1, apres }) {
  for (const preuve of [t0, t1, apres]) {
    if (!preuve || !['desactivation', 'sessions_absentes', 'defis_absents', 'alerte_remise'].every(champ => preuve[champ] === true) ||
        !Number.isInteger(preuve.revision_dossier) || preuve.revision_dossier < 0) {
      throw new Error('ETAT_SECURITE_RESTAURATION_REFUSE')
    }
  }
  if (t1.revision_dossier !== t0.revision_dossier + 1 || apres.revision_dossier !== t0.revision_dossier) {
    throw new Error('MARQUEUR_RESTAURATION_REFUSE')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [option, fichier] = process.argv.slice(2)
    if (option !== '--preuves-locales' || !fichier || process.argv.length !== 4) throw Error()
    const { attestation, hote, t0, t1, apres } = JSON.parse(await readFile(fichier, 'utf8'))
    verifierCibleRestauration(attestation, hote)
    verifierPreuvesRestauration({ t0, t1, apres })
    console.log('NEON RESTAURATION PREUVES_COHERENTES_HORS_RESEAU')
  } catch {
    console.error('NEON RESTAURATION PREUVES_REFUSEES')
    process.exitCode = 1
  }
}
