import { createHash } from 'node:crypto'
import { referencesFichiers } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { identifiantsChemin } from './referentiel.js'
import { supprimerObjetMarque } from './nettoyage.js'
import { lireCatalogueOrigine } from './stockage.js'

export async function preparerNettoyageMaintenance(stockage, instant) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const borne = exigerInstant(instant)
  const references = referencesFichiers(catalogue)
  const marques = catalogue.garbage.filter(marque => {
    const id = identifiantsChemin(marque.pathname)?.fichierId
    return id && !references.has(id) && !catalogue.pendingUploads[id] && exigerInstant(marque.eligibleAt) <= borne
  }).sort((a, b) => a.pathname.localeCompare(b.pathname)).slice(0, 10)
  const groupes = new Map()
  for (const marque of marques) {
    const id = identifiantsChemin(marque.pathname).fichierId
    const taille = catalogue.files[id]?.sizeBytes ?? null
    const groupe = groupes.get(marque.reason) ?? { raison: marque.reason, objets: 0, octets: 0 }
    groupe.objets++
    groupe.octets = groupe.octets === null || taille === null ? null : groupe.octets + taille
    groupes.set(marque.reason, groupe)
  }
  const revision = createHash('sha256').update(JSON.stringify([catalogue.revision, marques])).digest('hex')
  return { marques, revision, nb: marques.length, candidats: [...groupes.values()],
    octets: [...groupes.values()].reduce((total, groupe) => total === null || groupe.octets === null ? null : total + groupe.octets, 0) }
}

// Banc local exclusivement. Raccordement d'une mutation HTTP soumis à activation séparée.
export async function executerNettoyageMaintenance(stockage, { revision, instant, autoriser }) {
  const plan = await preparerNettoyageMaintenance(stockage, instant)
  if (plan.revision !== revision) throw new Error('PLAN_NETTOYAGE_MODIFIE')
  const resultat = { supprimes: 0, dejaAbsents: 0, aReprendre: 0 }
  for (const marque of plan.marques) {
    if (!await autoriser()) throw new Error('NETTOYAGE_NON_AUTORISE')
    try {
      const { etat } = await supprimerObjetMarque(stockage, marque, instant)
      if (etat === 'supprime') resultat.supprimes++
      else if (etat === 'deja_absent') resultat.dejaAbsents++
      else resultat.aReprendre++
    } catch { resultat.aReprendre++ }
  }
  return resultat
}
