import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'
import { verifierCibleRestauration, verifierPreuvesRestauration } from '../../scripts/recette/preuve-restauration-neon-b.mjs'

test('la restauration ne vise que l’hôte direct de la branche jetable identifiée', () => {
  const hote = 'ep-fixture-enfant.c-9.eu-central-1.aws.neon.tech'
  const attestation = { projet: cibleNeonB.idProjet, brancheSource: cibleNeonB.branche, brancheId: 'br-fixture',
    hoteSource: cibleNeonB.direct, hoteDirect: hote }
  verifierCibleRestauration(attestation, hote)
  for (const autre of [cibleNeonB.direct, cibleNeonB.pooler, hote.replace('.c-9', '-pooler.c-9')]) {
    assert.throws(() => verifierCibleRestauration({ ...attestation, hoteDirect: autre }, autre), /CIBLE_RESTAURATION_REFUSEE/)
  }
  assert.throws(() => verifierCibleRestauration({ ...attestation, projet: 'autre' }, hote), /CIBLE_RESTAURATION_REFUSEE/)
})

test('le rattrapage du marqueur ne suffit pas si une révocation ou une remise a été perdue', () => {
  const t0 = { desactivation: true, sessions_absentes: true, defis_absents: true, alerte_remise: true, revision_dossier: 3 }
  const t1 = { ...t0, revision_dossier: 4 }
  verifierPreuvesRestauration({ t0, t1, apres: { ...t0 } })
  for (const champ of ['desactivation', 'sessions_absentes', 'defis_absents', 'alerte_remise']) {
    assert.throws(() => verifierPreuvesRestauration({ t0, t1, apres: { ...t0, [champ]: false } }), /ETAT_SECURITE/)
  }
  assert.throws(() => verifierPreuvesRestauration({ t0, t1, apres: t1 }), /MARQUEUR/)
})
