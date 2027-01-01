import { creerOuvertureBlobLivraison } from '../documents/adaptateur-blob.js'
import { assemblerPreview } from './preview.js'
import { lireOptionsPostgresPreview, preparerPortsAuthPreview } from './auth-preview.js'
import { lireJournalComptes } from '../auth/journal.js'
import { creerPortNettoyageJournal } from '../auth/nettoyage-journal-livraison.js'
import { creerPortSqlPostgresJs } from '../../scripts/auth/runtime-postgres-js.js'
import { chargerPilotePreview } from './pilote-preview.js'

export async function preparerLivraison({ env, cible, preparerDocuments = () => ({}) }) {
  const signalerConnexion = env.VERCEL_ENV === 'preview' && cible?.livraison && cible.environnement === 'recette'
    ? etape => console.warn('PERI_RECETTE_CONNEXION', etape) : undefined
  const pilote = await chargerPilotePreview()
  let auth
  let lecteur
  let purge
  const nettoyer = cible?.environnement === 'production' && Boolean(env.FR_JOURNAL_PURGE_DATABASE_URL)
  const ouvrirPort = (uri, role) => creerPortSqlPostgresJs(pilote.postgres({
    ...lireOptionsPostgresPreview(cible, 'pooler', uri, role), max: 1, idle_timeout: 5
  }))
  const lireComptes = () => {
    lecteur ??= ouvrirPort(env.FR_JOURNAL_DATABASE_URL, 'fr_recette_journal_lecteur')
    return lireJournalComptes(lecteur)
  }
  const journalNettoyage = nettoyer ? (...args) => {
    purge ??= creerPortNettoyageJournal(ouvrirPort(env.FR_JOURNAL_PURGE_DATABASE_URL, 'fr_recette_journal_purge'))
    return purge(...args)
  } : undefined
  const portsAuth = () => {
    auth ??= preparerPortsAuthPreview({ env, cible, ...pilote, signalerConnexion })
    return auth
  }
  const ouvrirPoolGel = () => portsAuth().ouvrirPoolGel()
  return assemblerPreview({
    ...preparerDocuments({ env, cible, ...pilote, ouvrirPoolGel }),
    env, cible, ouvrirBlob: creerOuvertureBlobLivraison(cible), lireEvenementsComptes: lireComptes,
    portsMaintenance: { nettoyageManuel: nettoyer, journalNettoyage, apercuNettoyage: true },
    preparerAuth: () => portsAuth().preparerAuth(), ouvrirPoolGel, signalerConnexion
  })
}
