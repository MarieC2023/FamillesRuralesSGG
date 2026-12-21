import { libellesOccupation } from '../../shared/parametres-maintenance.js'

export const nomsServicesMaintenance = Object.freeze({
  sitePublic: 'Site public · Vercel',
  api: 'API · Vercel Functions',
  neon: 'Base de données · Neon',
  blob: 'Stockage · Vercel Blob'
})
export const etatsMaintenance = Object.freeze({
  operationnel: 'Opérationnel', avertissement: 'Perturbé', incident: 'Indisponible',
  non_verifie: 'Non vérifié', non_configure: 'Non configuré'
})
export const libellesRepartition = Object.freeze({
  originaux: 'Originaux', visuelsOptimises: 'Visuels optimisés', archives: 'Archives documentaires',
  corbeille: 'Corbeille', autres: 'Fichiers techniques et temporaires', photosEquipe: 'Photographies de l’équipe', imagesBenevoles: 'Images de la page Bénévoles'
})
export const libellesEtatsDocumentaires = Object.freeze({
  utiles: 'Actifs', programmes: 'Programmés', brouillonsOuRetires: 'Brouillons ou retirés', expires: 'Expirés', corbeille: 'En corbeille'
})
export const nomsSauvegardes = Object.freeze({ code: 'Code source · GitHub', base: 'Base de données · Neon', fichiers: 'Fichiers · Blob' })
const priorites = { critique: 'Critique', haute: 'Haute', normale: 'Normale', preventive: 'Maintenance préventive' }
export const porteesMaintenance = { api_repondante: 'Réponse de cette API', local_ou_simule: 'Contrôle local ou simulé',
  controle_rapporte: 'Contrôle rapporté', non_verifie: 'Non vérifié' }
export const diagnosticsMaintenance = Object.freeze({
  distant_hors_recette_locale: 'Sonde distante inactive dans cette recette locale. Qualifier la cible en Preview après autorisation.',
  fournisseur_absent: 'Fournisseur de mesure non configuré. Raccorder une source de preuves autorisée.',
  controle_sans_preuve: 'La sonde configurée n’a fourni aucune preuve exploitable. Vérifier la cible et le journal technique.',
  releve_perime_ou_invalide: 'Le relevé des mises à jour est périmé ou invalide. Fournir un relevé de moins de sept jours.',
  releve_indisponible: 'Aucun relevé exploitable du fournisseur. Vérifier la configuration et le résultat de la collecte autorisée.',
  inventaire_indisponible: 'Lecture du manifeste ou du verrou des dépendances en échec. Vérifier les fichiers du candidat.'
})
export function nomServiceMaintenance(id, environnement) {
  if (id !== 'api') return nomsServicesMaintenance[id]
  return environnement === 'local' ? 'API locale' : 'API de cet environnement'
}
const formateurVolume = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
export const volumeMaintenance = octets => Number.isSafeInteger(octets) && octets >= 0 ?
  formateurVolume.format(octets / (octets >= 1e9 ? 1e9 : 1e6)) + (octets >= 1e9 ? ' Go' : ' Mo') : 'Non mesuré'
const libelleEtat = valeur => etatsMaintenance[valeur] ?? etatsMaintenance.non_verifie
const dateIso = valeur => typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(valeur) &&
  Number.isFinite(Date.parse(valeur)) ? new Date(valeur).toISOString() : 'Non renseigné'
const compteur = valeur => Number.isSafeInteger(valeur) && valeur >= 0 ? valeur : 'Non mesuré'

const libellesActions = Object.freeze({ ...nomsServicesMaintenance, stockage: 'Marge de stockage',
  nettoyage: 'Nettoyage', inventaire: 'Relevé de stockage', restauration: 'Capacité de restauration' })

export function actionsMaintenance(rapport) {
  return (rapport?.actions ?? []).filter(action => (Object.hasOwn(libellesActions, action.id) || /^securite:(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(action.id)) &&
    Object.hasOwn(priorites, action.niveau)).map(action => ({ ...action, niveau: priorites[action.niveau] }))
}

export function promptMaintenance(action) {
  return action.prompt + '\nAucun déploiement direct en production.'
}

export function exporterMaintenanceMarkdown(rapport) {
  const stockage = rapport?.stockage
  const sha = /^[0-9a-f]{40}$/.test(rapport?.revisionDeployee ?? '') ? rapport.revisionDeployee : 'Non renseignée'
  const environnement = { local: 'Local', recette: 'Recette', production: 'Production' }[rapport?.environnement] ?? 'Non renseigné'
  const id = /^dpl_[a-zA-Z0-9]{6,60}$/.test(rapport?.deploiementId ?? '') ? rapport.deploiementId : 'Non renseigné'
  return [
    '# Rapport de maintenance', '', '- Dernière vérification du rapport — ' + dateIso(rapport?.releveAu),
    '- Environnement — ' + environnement, '- Révision — ' + sha,
    '- Identifiant du déploiement — ' + id, '- Date du dernier déploiement — ' + dateIso(rapport?.deploiementAu),
    '', '## État des services', '',
    ...Object.keys(nomsServicesMaintenance).map(cle => {
      const service = rapport?.services?.[cle]
      return '- ' + nomServiceMaintenance(cle, rapport?.environnement) + ' - ' + libelleEtat(service?.etat) +
        ' (' + (porteesMaintenance[service?.portee] ?? 'Non vérifié') + '), tentative ' + dateIso(service?.tentativeAu) +
        ', succès attesté ' + dateIso(service?.reussiteAu) + (service?.diagnostic ? '. ' + diagnosticsMaintenance[service.diagnostic] : '')
    }),
    ...(rapport?.environnement === 'local' ? ['- Exécution distante de Vercel Functions - Non vérifiée par ce rapport local'] : []),
    ...(rapport?.postgresLocal ? ['- PostgreSQL local - ' + (rapport.postgresLocal.operationnel ? 'Lecture vérifiée' : 'Lecture non vérifiée') +
      ', contrôle du rapport ' + dateIso(rapport.postgresLocal.controleAu)] : []),
    '', '## Mises à jour et sécurité', '',
    ...(rapport?.misesAJour?.diagnostic ? ['- ' + diagnosticsMaintenance[rapport.misesAJour.diagnostic]] : []),
    '- Dernière tentative de contrôle - ' + dateIso(rapport?.misesAJour?.controleAu),
    '- Date du relevé disponible - ' + dateIso(rapport?.misesAJour?.releveAu),
    '- Vulnérabilités relevées — ' + compteur(rapport?.misesAJour?.vulnerabilites),
    '- Mises à jour disponibles — ' + compteur(rapport?.misesAJour?.misesAJour),
    '', '## Sauvegardes et restauration', '',
    ...Object.entries(nomsSauvegardes).map(([cle, nom]) => '- ' + nom + ' — contrôle ' +
      dateIso(rapport?.sauvegardes?.[cle]?.controleAu) + ', sauvegarde confirmée ' +
      dateIso(rapport?.sauvegardes?.[cle]?.confirmeeAu) + ', test réussi ' + dateIso(rapport?.sauvegardes?.[cle]?.testReussiAu)),
    ...(rapport?.restaurationLocale ? ['- Restauration PostgreSQL jetable locale - ' + dateIso(rapport.restaurationLocale.date) +
      ', ' + compteur(rapport.restaurationLocale.relations) + ' relations, résultat conforme'] : []),
    '', '## Stockage', '',
    '- Révision du catalogue pour ce relevé - ' + (stockage?.revisionCatalogue ?? 'Non renseignée'),
    '- Documents gérés du tableau de bord au même relevé (sous-total hors portraits) - ' + volumeMaintenance(stockage?.octetsTableauDocuments),
    '- Catalogue complet, fichiers distincts - ' + volumeMaintenance(stockage?.octetsCatalogue),
    '- Utilisation physique - ' + volumeMaintenance(stockage?.octetsPhysiques),
    '- Quota fournisseur - ' + volumeMaintenance(stockage?.quotaOctets),
    '- Budget de référence - ' + volumeMaintenance(stockage?.budgetOctets),
    '- Occupation du budget par le catalogue complet - ' + (stockage?.catalogueBudget?.ratio == null ?
      libellesOccupation.non_verifie : new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
        .format(stockage.catalogueBudget.ratio / 100) + ' · ' + libellesOccupation[stockage.catalogueBudget.seuil]),
    '- Archives documentaires, fichiers distincts - ' + volumeMaintenance(stockage?.octetsArchivesDocumentaires),
    '- Archives exclusivement dans cette catégorie de ventilation - ' + volumeMaintenance(stockage?.repartition?.archives),
    ...Object.entries(stockage?.archivesDansVentilation ?? {}).map(([cle, octets]) =>
      '  - Fichiers du résumé classés sous ' + (libellesRepartition[cle] ?? 'hors périmètre') + ' - ' + volumeMaintenance(octets) + ' (' + octets + ' octets)'),
    '- Ventilation Archives hors résumé documentaire - ' + volumeMaintenance(stockage?.octetsArchivesVentilationHorsResume),
    '- Images historiques Bénévoles hors catalogue - ' + volumeMaintenance(stockage?.octetsImagesBenevolesHistoriques),
    '- Ventilation du catalogue sans double comptage',
    ...Object.entries(libellesRepartition).map(([cle, nom]) => '  - ' + nom + ' - ' + volumeMaintenance(stockage?.repartition?.[cle]) +
      (Number.isSafeInteger(stockage?.repartition?.[cle]) ? ' (' + stockage.repartition[cle] + ' octets)' : '')),
    '- Volumes par état documentaire, avec recoupements possibles',
    ...Object.entries(libellesEtatsDocumentaires).map(([cle, nom]) => '  - ' + nom + ' - ' + volumeMaintenance(stockage?.ventilation?.[cle]?.octetsUniques)),
    '- Dernier nettoyage réussi — ' + dateIso(stockage?.dernierNettoyageReussi),
    '', '## Alertes et interventions', '', '- Envoi — ' + libelleEtat(rapport?.alertesMail?.etat),
    '- Dernier envoi réussi — ' + dateIso(rapport?.alertesMail?.dernierSuccesAu),
    '- Alertes en attente — ' + compteur(rapport?.alertesMail?.enAttente),
    ...actionsMaintenance(rapport).map(action => '- ' + action.niveau + ' · ' + (libellesActions[action.id] ?? action.id.slice('securite:'.length))),
    ''
  ].join('\n')
}
