import { mesurerOccupation, seuilsMaintenance } from '../../shared/parametres-maintenance.js'
import { lireCapaciteMaintenance, lireEtatsMaintenance } from './politique-maintenance.js'

const dateIso = valeur => typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(valeur) &&
  Number.isFinite(Date.parse(valeur)) ? new Date(valeur).toISOString() : null
const entier = valeur => Number.isSafeInteger(valeur) && valeur >= 0 ? valeur : null
const groupes = ['originaux', 'visuelsOptimises', 'archives', 'corbeille', 'autres', 'photosEquipe', 'imagesBenevoles']

export function creerRapportMaintenance({ lecture, instant, sha, deploiementId, deploiementAu, environnement, mesuresServices, mesureStockage,
  parametres, releveVersions, preuvesSauvegardes, etatAlertes, testMailDisponible, postgresLocal, servicesConfigures = [], releveVersionsConfigure = false }) {
  const releve = dateIso(lecture?.releveAu)
  const dernier = lecture?.nettoyage
  const statut = ['termine', 'partiel', 'echec'].includes(dernier?.status) ? dernier.status : null
  const capacite = lireCapaciteMaintenance(mesureStockage, instant)
  const seuils = parametres?.seuils ?? seuilsMaintenance
  const budgetOctets = entier(parametres?.budgetOctets)
  const octetsCatalogue = entier(lecture?.octetsConnusUniques)
  const reference = capacite.quotaOctets !== null ? 'quota_fournisseur' : budgetOctets > 0 ? 'budget_catalogue' : null
  const base = reference === 'quota_fournisseur' ? capacite.quotaOctets : budgetOctets
  const volume = reference === 'quota_fournisseur' ? capacite.octetsPhysiques : octetsCatalogue
  const { ratio, seuil } = mesurerOccupation(volume, base, seuils)
  const catalogueBudget = mesurerOccupation(octetsCatalogue, budgetOctets, seuils)
  const rapport = {
    versionRapport: 1,
    environnement: ['local','recette','production'].includes(environnement) ? environnement : null,
    deploiementId: /^dpl_[a-zA-Z0-9]{6,60}$/.test(deploiementId ?? '') ? deploiementId : null,
    releveAu: dateIso(instant),
    deploiementAu: datePassee(deploiementAu, instant),
    revisionDeployee: typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) ? sha : null,
    services: Object.fromEntries(Object.entries(lireEtatsMaintenance({ ...mesuresServices,
      api: { preuve: 'controle_effectue', etat: 'operationnel', controleAu: instant }
    }, instant)).map(([id, service]) => [id, { ...service,
      portee: id === 'api' ? 'api_repondante' : service.etat === 'non_verifie' ? 'non_verifie' :
        environnement === 'local' ? 'local_ou_simule' : 'controle_rapporte',
      diagnostic: id === 'api' || service.etat !== 'non_verifie' ? null : servicesConfigures.includes(id) ?
        'controle_sans_preuve' : environnement === 'local' ? 'distant_hors_recette_locale' : 'fournisseur_absent',
      tentativeAu: datePassee(id === 'api' ? instant : mesuresServices?.[id]?.tentativeAu ?? mesuresServices?.[id]?.controleAu, instant),
      reussiteAu: service.etat === 'operationnel' ? service.controleAu : null }])),
    postgresLocal: environnement === 'local' ? { controleAu: dateIso(instant), operationnel: postgresLocal === true } : null,
    stockage: {
      releveAu: releve,
      etat: releve ? 'operationnel' : 'avertissement',
      octetsCatalogue, ...capacite, budgetOctets, seuils, seuil, ratio, reference, catalogueBudget,
      revisionCatalogue: entier(lecture?.revisionCatalogue),
      octetsTableauDocuments: entier(lecture?.octetsTableauDocuments),
      octetsArchivesVentilationHorsResume: entier(lecture?.octetsArchivesVentilationHorsResume),
      archivesDansVentilation: lecture?.archivesDansVentilation ? Object.fromEntries([...groupes, 'horsPerimetre']
        .map(nom => [nom, entier(lecture.archivesDansVentilation[nom])]).filter(([, octets]) => octets !== null)) : null,
      octetsImagesBenevolesHistoriques: entier(lecture?.octetsImagesBenevolesHistoriques),
      octetsArchivesDocumentaires: entier(lecture?.octetsArchivesDocumentaires),
      ventilation: lireVentilation(lecture),
      repartition: Object.fromEntries(groupes.map(nom => [nom, entier(lecture?.repartitionMaintenance?.[nom])])),
      suppressionsEnAttente: entier(lecture?.suppressionsLogiquesEnAttente),
      octetsRecuperables: entier(lecture?.octetsPotentiellementRecuperables),
      dernierInventaireReussi: dateIso(lecture?.dernierInventaireReussi),
      objetsOrphelinsMarques: entier(lecture?.objetsOrphelinsMarques),
      marquesEligibles: entier(lecture?.marquesEligibles),
      dernierNettoyage: statut && dateIso(dernier.at) ? { statut, controleAu: dateIso(dernier.at) } : null,
      dernierNettoyageReussi: dateIso(lecture?.dernierSuccesNettoyage)
    },
    misesAJour: formaterVersions(releveVersions, instant, releveVersionsConfigure),
    restaurationLocale: formaterRestaurationLocale(preuvesSauvegardes?.restaurationLocale, instant),
    sauvegardes: Object.fromEntries(['base', 'fichiers', 'code'].map(nom => [nom, formaterSauvegarde(preuvesSauvegardes?.[nom], instant)])),
    alertesMail: { testDisponible: testMailDisponible === true, etat: etatAlertes?.etat === 'operationnel' ? 'operationnel' : 'non_configure',
      nombreDestinataires: parametres ? parametres.destinataires.length : null,
      dernierSuccesAu: datePassee(etatAlertes?.dernierSuccesAu, instant), enAttente: entier(etatAlertes?.enAttente) }
  }
  return { ...rapport, actions: actionsMaintenance(rapport) }
}

function lireVentilation(lecture) {
  return Object.fromEntries(Object.entries(lecture?.groupes ?? {}).filter(([nom]) =>
    ['utiles','programmes','expires','corbeille','brouillonsOuRetires'].includes(nom))
    .map(([nom, groupe]) => [nom, { documents: entier(groupe.documents), octetsUniques: entier(groupe.octetsUniques) }]))
}

function datePassee(date, instant) {
  const valide = dateIso(date)
  return valide && Date.parse(valide) <= Date.parse(instant) ? valide : null
}

function formaterVersions(releve, instant, releveConfigure) {
  const details = (releve?.directes ?? []).filter(item => typeof item.nom === 'string' &&
    /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(item.nom) && typeof item.version === 'string' &&
    /^[0-9][a-z0-9.+-]{0,40}$/i.test(item.version)).map(({ nom, version, perimetre, derniere, evolution }) => ({ nom, version,
      derniere: /^[0-9][a-z0-9.+-]{0,40}$/i.test(derniere ?? '') ? derniere : null,
      evolution: ['majeure','mineure','correctif','a_verifier','aucune'].includes(evolution) ? evolution : null,
      perimetre: perimetre === 'developpement' ? 'developpement' : 'application' }))
  const dateAvis = datePassee(releve?.releveDate, instant)
  const avis = dateAvis && Array.isArray(releve.securite) ? releve.securite.filter(item =>
    /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(item.nom) &&
    ['info','low','moderate','high','critical','a_verifier'].includes(item.severite))
    .map(({ nom, severite, direct, production }) => ({ nom, severite, direct: direct === true, production: typeof production === 'boolean' ? production : null })) : null
  return { etat: dateAvis ? 'verifie' : 'non_verifie', diagnostic: dateAvis ? null :
    ['fournisseur_absent','releve_perime_ou_invalide','releve_indisponible','inventaire_indisponible'].includes(releve?.statutReleve) ?
      releve.statutReleve : releveConfigure ? 'releve_indisponible' : 'fournisseur_absent', controleAu: dateIso(releve?.controleAu), releveAu: dateAvis,
    vulnerabilites: avis === null ? null : avis.length, avis,
    misesAJour: dateAvis && releve.misesAJour === 'releve_fourni' ? details.filter(item =>
      ['majeure','mineure','correctif'].includes(item.evolution)).length : null,
    inventairePaquets: entier(releve?.paquetsVerrouilles), details, node: /^\d+\.\d+\.\d+$/.test(releve?.node ?? '') ? releve.node : null }
}

function formaterRestaurationLocale(mesure, instant) {
  const date = datePassee(mesure?.date, instant)
  const relations = entier(mesure?.relations)
  return date && relations > 0 && mesure?.preuve === 'postgresql_jetable_verifie' ?
    { date, relations, environnement: 'local', perimetre: 'PostgreSQL de recette', resultat: 'conforme' } : null
}

function formaterSauvegarde(mesure, instant) {
  const controleAu = mesure?.preuve === 'copie_independante_verifiee' ? datePassee(mesure.controleAu, instant) : null
  const testReussiAu = mesure?.preuveRestauration === 'restauration_isolee_verifiee' ? datePassee(mesure.testReussiAu, instant) : null
  const cible = ['local','recette','production'].includes(mesure?.environnement) ? mesure.environnement : null
  const prochaine = testReussiAu ? new Date(testReussiAu) : null
  if (prochaine) prochaine.setUTCDate(prochaine.getUTCDate() + 90)
  const confirmeeAu = mesure?.preuve === 'copie_independante_verifiee' ? datePassee(mesure.confirmeeAu, instant) : null
  return { etat: controleAu ? 'verifie' : 'non_verifie', controleAu, confirmeeAu, testReussiAu, environnement: cible,
    prochainTestAu: prochaine?.toISOString() ?? null, objets: controleAu ? entier(mesure.objets) : null,
    octets: controleAu ? entier(mesure.octets) : null }
}

const noms = { sitePublic: 'Site public Vercel', api: 'Vercel Functions', neon: 'Neon', blob: 'Vercel Blob' }
const ordre = { critique: 0, haute: 1, normale: 2, preventive: 3 }

function actionsMaintenance({ services, stockage, sauvegardes, restaurationLocale, releveAu, revisionDeployee, misesAJour, environnement }) {
  const actions = []
  function ajouter(id, titre, niveau, probleme, consequence, procedure) {
    const service = services[id]
    const datePreuve = service?.controleAu ?? (id.startsWith('securite:') ? misesAJour.releveAu :
      id === 'restauration' ? restaurationLocale?.date : id === 'stockage' ? stockage.releveAu : id === 'nettoyage' ? stockage.dernierNettoyage?.controleAu : null)
    actions.push({ id, titre, niveau, probleme, consequence, procedure,
      prompt: [
        titre, 'Environnement observé — ' + (environnement ?? 'non renseigné'),
        'Révision — ' + (revisionDeployee ?? 'non vérifiée'),
        (niveau === 'preventive' ? 'Prévention — ' : 'Constat — ') + probleme,
        'Preuve horodatée — ' + (datePreuve ?? 'non disponible'),
        'À confirmer — identité de la cible, portée et cause du constat.',
        'Contrôles — ' + procedure,
        'Résultat attendu — expliquer la cause et confirmer l’état du service ou du contrôle dans l’environnement attesté.',
        'Restrictions — conserver les données, permissions et secrets. Demander une autorisation avant accès distant, écriture persistante, envoi ou déploiement.',
        'Livrables — relever les preuves, les tests ciblés sur ressources jetables, leurs résultats et les réserves.'
      ].join('\n') })
  }
  for (const [service, resultat] of Object.entries(services)) {
    if (['incident','avertissement'].includes(resultat.etat)) ajouter(service, 'Vérifier ' + noms[service],
      resultat.etat === 'incident' ? 'critique' : 'haute', resultat.etat === 'incident' ? 'Incident confirmé.' : 'Un contrôle a détecté une perturbation.',
      'Le service concerné peut être dégradé.', 'Consulter les preuves horodatées et vérifier la cible autorisée.')
  }
  if (['critique','alerte','vigilance'].includes(stockage.seuil)) ajouter('stockage', 'Contrôler la marge de stockage',
    stockage.seuil === 'critique' ? 'critique' : stockage.seuil === 'alerte' ? 'haute' : 'normale',
    stockage.reference === 'budget_catalogue' ? 'Le catalogue a franchi le seuil du budget renseigné.' : 'Le compteur du fournisseur a franchi un seuil.',
    'La capacité pour les prochains dépôts peut diminuer.', 'Vérifier le compteur et examiner le plan de nettoyage en lecture seule.')
  if (['echec','partiel'].includes(stockage.dernierNettoyage?.statut)) ajouter('nettoyage', 'Examiner le nettoyage',
    stockage.dernierNettoyage.statut === 'echec' ? 'haute' : 'normale', 'Le dernier nettoyage est en échec ou partiel.',
    'Des objets restent en attente.', 'Vérifier les marqueurs et conserver les objets dont l’état reste incertain.')
  for (const avis of (misesAJour.avis ?? []).filter(item => ['high','critical'].includes(item.severite)).slice(0,20)) {
    const version = misesAJour.details.find(item => item.nom === avis.nom)?.version
    ajouter('securite:' + avis.nom, 'Examiner la dépendance ' + avis.nom, avis.severite === 'critical' ? 'critique' : 'haute',
      'Un avis de sécurité a été relevé' + (version ? ' pour la version ' + version : '') + '.',
      avis.production === true ? 'La dépendance intervient en production.' : 'Le périmètre affecté reste à confirmer.',
      'Vérifier l’avis officiel et préparer une mise à jour ciblée compatible.')
  }
  if (!stockage.releveAu) ajouter('inventaire', 'Contrôler le relevé de stockage', 'haute', 'Le relevé du catalogue est indisponible.',
    'Les volumes sont inconnus.', 'Relire le catalogue de l’environnement attesté.')
  const fournisseurs = { code: 'GitHub', base: 'Neon', fichiers: 'Blob' }
  const aQualifier = Object.entries(sauvegardes).filter(([, item]) =>
    !item.testReussiAu || Date.parse(item.prochainTestAu) <= Date.parse(releveAu))
    .map(([cle]) => fournisseurs[cle])
  if (aQualifier.length) {
    ajouter('restauration', 'Qualifier les restaurations fournisseurs', 'preventive',
      'Restaurations fournisseurs encore à qualifier ou à renouveler — ' + aQualifier.join(', ') + '.' + (restaurationLocale ?
        ' La restauration PostgreSQL locale est attestée sur ' + restaurationLocale.relations + ' relations.' : ''),
      'Les données distantes nécessitent leurs propres preuves.',
      'Limiter les contrôles aux fournisseurs énumérés. Préparer une restauration sur une cible isolée après autorisation.')
  }
  return actions.sort((a,b) => ordre[a.niveau] - ordre[b.niveau])
}
