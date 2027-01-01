import { mesurerOccupation } from '../../shared/parametres-maintenance.js'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { documentaire, id, maintenant, portMemoire } from './fixtures.mjs'
import { avancerControle, collecterServicesMaintenance } from '../../server/documents/controles-maintenance.js'
import { normaliserParametresMaintenance } from '../../server/documents/parametres-maintenance.js'
import { lireIndicateursStockage } from '../../server/documents/indicateurs-stockage.js'
import { creerRapportMaintenance } from '../../server/documents/rapport-maintenance.js'
import { preparerNettoyageMaintenance, executerNettoyageMaintenance } from '../../server/documents/nettoyage-maintenance.js'
import { marquerObjetInutilise } from '../../server/documents/nettoyage.js'
import { exporterMaintenanceMarkdown } from '../../src/admin/rapportMaintenance.js'
import { seuilsMaintenance } from '../../shared/parametres-maintenance.js'

test('preuve locale, ventilation par état et diagnostics du rapport ne certifient aucun fournisseur', () => {
  const instant = '2027-01-05T12:00:00Z'
  const rapport = creerRapportMaintenance({ environnement: 'local', instant, postgresLocal: true,
    lecture: { releveAu: instant, groupes: { utiles: { documents: 1, octetsUniques: 1000000 } } },
    preuvesSauvegardes: { restaurationLocale: { date: '2026-12-21T18:31:01.906Z', relations: 21, preuve: 'postgresql_jetable_verifie' },
      code: { preuveRestauration: 'restauration_isolee_verifiee', testReussiAu: '2027-01-03T10:00:00Z' } } })
  assert(rapport.postgresLocal.operationnel)
  assert.equal(rapport.services.neon.etat, 'non_verifie')
  assert.equal(rapport.services.neon.diagnostic, 'distant_hors_recette_locale')
  assert.equal(rapport.misesAJour.diagnostic, 'fournisseur_absent')
  assert.equal(rapport.sauvegardes.base.testReussiAu, null)
  const action = rapport.actions.find(action => action.id === 'restauration')
  assert.match(action.prompt, /21 relations/)
  assert.match(action.prompt, /2026-12-21T18:31:01\.906Z/)
  assert.match(action.prompt, /— Neon, Blob\./)
  assert.doesNotMatch(action.prompt, /GitHub/)
  const exporte = exporterMaintenanceMarkdown(rapport)
  assert(exporte.includes('Actifs - 1 Mo'))
})

test('Occupation commune avec les seuils exacts et un budget distinct du quota', () => {
  const budget = 800_000_000
  assert.deepEqual(mesurerOccupation(559_999_999, budget), { ratio: 70, seuil: 'normal' })
  assert.equal(mesurerOccupation(560_000_000, budget).seuil, 'vigilance')
  assert.equal(mesurerOccupation(680_000_000, budget).seuil, 'alerte')
  assert.equal(mesurerOccupation(760_000_000, budget).seuil, 'critique')
  assert.deepEqual(mesurerOccupation(900_000_000, budget), { ratio: 112.5, seuil: 'critique' })
  assert.deepEqual(mesurerOccupation(null, budget), { ratio: null, seuil: 'non_verifie' })
})

test('les preuves de panne et de reprise sont confirmées sans compter un nouveau clic', async () => {
  const cadre = '2027-01-05T12:'
  const sondes = await collecterServicesMaintenance({
    sitePublic: async () => ({ resultat: 'ok' }), neon: async () => ({ preuve: 'controle_effectue', resultat: 'echec' })
  }, cadre + '00:00Z')
  assert.deepEqual(sondes, { neon: 'echec' })
  let etat = avancerControle(null, sondes.neon, cadre + '00:00Z')
  assert.equal(etat.etat, 'avertissement')
  assert.equal(avancerControle(etat, 'echec', cadre + '00:09Z'), etat)
  etat = avancerControle(etat, 'echec', cadre + '01:00Z')
  assert.equal(etat.transition, 'panne')
  etat = avancerControle(etat, 'ok', cadre + '02:00Z')
  assert.equal(etat.etat, 'incident')
  etat = avancerControle(etat, 'ok', cadre + '03:00Z')
  assert.equal(etat.transition, 'retablissement')
  assert.equal(etat.etat, 'operationnel')
})

test('paramètres et rapport valident le budget, dédupliquent les destinataires et ne publient pas leurs adresses', () => {
  const destinataire = { adresse: ' Recette@exemple.invalid ', categories: ['panne', 'retablissement'] }
  const valeurs = { revision: 1, budgetOctets: 1_000, seuils: seuilsMaintenance, destinataires: [destinataire] }
  const parametres = normaliserParametresMaintenance(valeurs)
  assert.equal(parametres.destinataires[0].adresse, 'recette@exemple.invalid')
  assert.equal(normaliserParametresMaintenance({ ...valeurs, destinataires: [destinataire, destinataire] }), null)
  assert.equal(normaliserParametresMaintenance({ ...valeurs, seuils: { vigilance: 90, attention: 85, critique: 95 } }), null)
  const rapport = creerRapportMaintenance({ lecture: { releveAu: maintenant, octetsConnusUniques: 870 }, instant: maintenant,
    parametres, deploiementId: 'indiscret@exemple.invalid' })
  assert.equal(rapport.stockage.seuil, 'alerte')
  assert.equal(rapport.stockage.reference, 'budget_catalogue')
  assert.equal(rapport.stockage.octetsPhysiques, null)
  assert.equal(rapport.alertesMail.nombreDestinataires, 1)
  assert(!JSON.stringify(rapport).includes('exemple.invalid'))
  assert.deepEqual(rapport.actions.map(a => a.id), ['stockage', 'restauration'])
})

test('le nettoyage local exige le même plan et conserve tout objet référencé', async () => {
  const etat = documentaire({ nombre: 2 })
  etat.documents[id(2)].current = null
  const utiles = etat.files[id(101)]
  const candidats = etat.files[id(102)]
  const stockage = portMemoire(etat, [utiles, candidats])
  assert.equal(await marquerObjetInutilise(stockage, utiles, maintenant), null)
  assert(await marquerObjetInutilise(stockage, candidats, maintenant))
  const plan = await preparerNettoyageMaintenance(stockage, maintenant)
  assert.equal(plan.nb, 1)
  await assert.rejects(executerNettoyageMaintenance(stockage, {
    revision: 'plan-altere', instant: maintenant, autoriser: () => true
  }), /PLAN_NETTOYAGE_MODIFIE/)
  await assert.rejects(executerNettoyageMaintenance(stockage, {
    revision: plan.revision, instant: maintenant, autoriser: () => false
  }), /NETTOYAGE_NON_AUTORISE/)
  assert.deepEqual(await executerNettoyageMaintenance(stockage, {
    revision: plan.revision, instant: maintenant, autoriser: () => true
  }), { supprimes: 1, dejaAbsents: 0, aReprendre: 0 })
  assert(stockage.lireEtat().files[id(101)])
})

test('un fournisseur lent ou défaillant ne bloque pas une autre sonde et ne produit pas de fausse preuve', async () => {
  let annule = false
  const resultat = await collecterServicesMaintenance({
    sitePublic: ({ signal }) => new Promise(() => signal.addEventListener('abort', () => { annule = true })),
    neon: async () => { throw new Error('Détail privé fournisseur') },
    blob: async () => ({ preuve: 'controle_effectue', resultat: 'ok' })
  }, maintenant, 25)
  assert.deepEqual(resultat, { blob: 'ok' })
  assert.equal(annule, true)
})
test('l’export partage le volume des archives et distingue API locale, tentative et résultat', () => {
  const instant = '2027-01-05T12:00:00Z'
  const rapport = creerRapportMaintenance({ environnement: 'local', instant,
    lecture: { releveAu: instant, octetsConnusUniques: 1_250_000_000, octetsArchivesDocumentaires: 12_220_000 },
    mesuresServices: { neon: { tentativeAu: instant } } })
  const exporte = exporterMaintenanceMarkdown(rapport)
  assert.match(exporte, /API locale - Opérationnel/)
  assert.match(exporte, /Exécution distante de Vercel Functions - Non vérifiée/)
  assert.match(exporte, /1,25 Go/)
  assert.match(exporte, /12,22 Mo/)
  assert.equal(rapport.services.neon.reussiteAu, null)
  assert(rapport.actions.some(action => action.prompt.includes('Environnement observé — local')))
})
test('un même relevé rapproche tableau de bord, catalogue et archive partagée', async () => {
  const etat = documentaire()
  etat.schemaVersion = 3
  const document = etat.documents[id(1)]
  document.anciennesVersions = [{ id: 'a'.repeat(64), remplaceeLe: maintenant,
    contenu: { ...document.current, title: 'Version antérieure avec le même fichier' } }]
  const port = portMemoire(etat)
  const autorisations = { maintenant, autoriser: async () => true, autoriserMaintenance: async () => true }
  const tableau = await lireIndicateursStockage(port, autorisations)
  const lecture = await lireIndicateursStockage(port, { ...autorisations, rapportMaintenance: true })
  const rapport = creerRapportMaintenance({ lecture, instant: maintenant })
  assert.equal(rapport.stockage.octetsTableauDocuments, tableau.octetsConnusUniques)
  assert.equal(rapport.stockage.octetsCatalogue, 120)
  assert.equal(rapport.stockage.octetsArchivesDocumentaires, 120)
  assert.equal(rapport.stockage.repartition.archives, 0)
  assert.deepEqual(rapport.stockage.archivesDansVentilation, { originaux: 120 })
  assert.equal(rapport.stockage.octetsArchivesVentilationHorsResume, 0)
  assert.match(exporterMaintenanceMarkdown(rapport), /Fichiers du résumé classés sous .*120 o/)
  assert.equal(port.traces.filter(t => t === 'lecture-origine').length, 2)
})
