import { lireCapaciteMaintenance, lireEtatsMaintenance } from './politique-maintenance.js'

const dateIso = valeur => typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(valeur) &&
  Number.isFinite(Date.parse(valeur)) ? new Date(valeur).toISOString() : null
const entier = valeur => Number.isSafeInteger(valeur) && valeur >= 0 ? valeur : null
const groupes = ['originaux', 'visuelsOptimises', 'archives', 'corbeille', 'autres']

export function creerRapportMaintenance({ lecture, instant, sha, mesuresServices, mesureStockage }) {
  const releve = dateIso(lecture?.releveAu)
  const dernier = lecture?.nettoyage
  const statut = ['termine', 'partiel', 'echec'].includes(dernier?.status) ? dernier.status : null
  return {
    versionRapport: 1,
    releveAu: dateIso(instant),
    revisionDeployee: typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) ? sha : null,
    services: lireEtatsMaintenance({ ...mesuresServices,
      api: { preuve: 'controle_effectue', etat: 'operationnel', controleAu: instant }
    }, instant),
    stockage: {
      releveAu: releve,
      etat: releve ? 'operationnel' : 'avertissement',
      octetsCatalogue: entier(lecture?.octetsConnusUniques),
      ...lireCapaciteMaintenance(mesureStockage, instant),
      repartition: Object.fromEntries(groupes.map(nom => [nom, entier(lecture?.repartitionMaintenance?.[nom])])),
      suppressionsEnAttente: entier(lecture?.suppressionsLogiquesEnAttente),
      octetsRecuperables: entier(lecture?.octetsPotentiellementRecuperables),
      dernierInventaireReussi: dateIso(lecture?.dernierInventaireReussi),
      objetsOrphelinsMarques: entier(lecture?.objetsOrphelinsMarques),
      marquesEligibles: entier(lecture?.marquesEligibles),
      dernierNettoyage: statut && dateIso(dernier.at) ? { statut, controleAu: dateIso(dernier.at) } : null,
      dernierNettoyageReussi: dateIso(lecture?.dernierSuccesNettoyage)
    },
    misesAJour: { etat: 'non_verifie', controleAu: null },
    sauvegardes: {
      base: { controleAu: null, testReussiAu: null },
      fichiers: { controleAu: null, testReussiAu: null },
      code: { controleAu: null, testReussiAu: null }
    },
    alertesMail: { etat: 'non_configure', dernierSuccesAu: null }
  }
}
