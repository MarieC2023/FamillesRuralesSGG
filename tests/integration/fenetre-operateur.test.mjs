import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifierFenetre } from '../../scripts/recette/verifier-fenetre-operateur.mjs'

const cible = type => ({
  vercel: { projet: 'prj_fixture', deploiement: 'dpl_' + type,
    hote: type + '.vercel.app', sha: 'a'.repeat(40), protege: type === 'recette' },
  neon: { projet: 'projet-' + type, branche: 'br-' + type,
    direct: 'ep-' + type + '.c-1.eu-central-1.aws.neon.tech',
    pooler: 'ep-' + type + '-pooler.c-1.eu-central-1.aws.neon.tech' },
  blob: { store: 'store_' + type, prive: true }
})
const maintenant = Date.parse('2026-12-21T12:00:00Z')
const fixture = () => ({
  autorisation: { operation: 'pdf', debut: '2026-12-21T11:00:00Z', fin: '2026-12-21T13:00:00Z',
    recette: cible('recette'), production: cible('production') },
  observation: { environnement: 'preview', cible: cible('recette') }
})
const verifier = ({ autorisation, observation }, operation = 'pdf', instant = maintenant) =>
  verifierFenetre(autorisation, observation, operation, instant)

test('un même projet Vercel peut héberger les deux déploiements distincts', () => {
  assert.deepEqual(verifier(fixture()), { statut: 'CONCORDANCE_LOCALE', operation: 'pdf' })
})

test('portée, heure, environnement et SHA restent bloquants', () => {
  assert.throws(() => verifier(fixture(), 'blob'), /FENETRE_OPERATEUR_REFUSEE/)
  assert.throws(() => verifier(fixture(), 'pdf', Date.parse('2026-12-21T13:00:00Z')), /FENETRE_OPERATEUR_REFUSEE/)
  const f = fixture()
  f.observation.environnement = 'production'
  assert.throws(() => verifier(f), /FENETRE_OPERATEUR_REFUSEE/)
  f.observation.environnement = 'preview'
  f.observation.cible.vercel.sha = 'b'.repeat(40)
  assert.throws(() => verifier(f), /CIBLE_OPERATEUR_DIVERGENTE/)
})

test('aucune identité de production ni store public ne peut être repris', () => {
  for (const [famille, propriete] of [
    ['vercel', 'deploiement'], ['vercel', 'hote'], ['neon', 'projet'], ['neon', 'branche'], ['blob', 'store']
  ]) {
    const f = fixture()
    f.autorisation.recette[famille][propriete] = f.autorisation.production[famille][propriete]
    assert.throws(() => verifier(f), /ISOLATION_OPERATEUR_REFUSEE/)
  }
  const f = fixture()
  f.autorisation.recette.blob.prive = false
  assert.throws(() => verifier(f), /ISOLATION_OPERATEUR_REFUSEE/)
})

test('une exclusion absente exige deux références indépendantes et ne dispense pas de cibler la Preview', () => {
  const f = fixture()
  f.autorisation.production.blob = { absent: true, preuveRef: 'accord-operatrice-fixture' }
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.observation.absencesProduction = { blob: 'constat-inventaire-fixture' }
  assert.equal(verifier(f).statut, 'CONCORDANCE_LOCALE')
  f.observation.absencesProduction.blob = 'accord-operatrice-fixture'
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.observation.absencesProduction.blob = 'constat-inventaire-fixture'
  f.observation.cible.blob = { absent: true, preuveRef: 'autre' }
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.observation.cible = cible('recette')
  f.autorisation.production.vercel = { absent: true, preuveRef: 'accord-vercel' }
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
})

test('une exclusion Neon sans pooler ne dispense pas de prouver le pooler de recette', () => {
  const f = fixture()
  f.autorisation.production.neon.pooler = null
  assert.equal(verifier(f).statut, 'CONCORDANCE_LOCALE')
  f.autorisation.recette.neon.pooler = null
  f.observation.cible.neon.pooler = null
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
})

test('le format exige les identifiants API Vercel sur les deux cibles', () => {
  const f = fixture()
  f.autorisation.production.vercel.deploiement = 'referenceTableauDeBord123'
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.autorisation.production.vercel.deploiement = 'dpl_production'
  f.autorisation.recette.vercel.deploiement = 'referenceTableauDeBord456'
  f.observation.cible.vercel.deploiement = 'referenceTableauDeBord456'
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
})

test('le format refuse les secrets et la confusion entre pooler et accès direct', () => {
  const f = fixture()
  f.observation.cible.neon.direct = 'postgresql://fixture:fixture@localhost'
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.observation.cible.neon.direct = f.autorisation.recette.neon.direct
  f.observation.cible.neon.pooler = f.autorisation.recette.neon.direct
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
  f.observation.cible.neon.pooler = f.autorisation.recette.neon.pooler
  f.observation.cible.blob.cleNonAutorisee = 'fixture'
  assert.throws(() => verifier(f), /ATTESTATION_FORMAT_REFUSE/)
})
