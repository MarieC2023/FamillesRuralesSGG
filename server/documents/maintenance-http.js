import process from 'node:process'
import { inventorierDependances } from '../../scripts/recette/inventorier-dependances.mjs'
import { lireIndicateursStockage } from './indicateurs-stockage.js'
import { creerRapportMaintenance } from './rapport-maintenance.js'
import { simulerConservation } from './conservation-documentaire.js'
import { lireCatalogueOrigine } from './stockage.js'
import { collecterServicesMaintenance, conserverInventaireMaintenance, enregistrerControlesMaintenance, lireControlesMaintenance, releverFournisseurMaintenance } from './controles-maintenance.js'
import { lireParametresMaintenance, modifierParametresMaintenance, normaliserParametresMaintenance } from './parametres-maintenance.js'
import { preparerNettoyageMaintenance } from './nettoyage-maintenance.js'
import { apercuNettoyageManuel, nettoyerManuellement } from './nettoyage-manuel.js'
import { instantValide } from './dates.js'
import { lireCommandeAlertes, lirePolitiqueAlertes, modifierPolitiqueAlertes } from './politique-alertes.js'

export const racineMaintenance = '/api/admin/documents/maintenance'
const sansPort = async () => null
const disponible = promesse => Promise.resolve().then(promesse).catch(() => null)

async function ouvrirInventaireVersions(instant, lireReleve) {
  const [{ default: manifeste }, { default: verrou }] = await Promise.all([
    import('../../package.json', { with: { type: 'json' } }), import('../../package-lock.json', { with: { type: 'json' } })
  ])
  const releve = await releverFournisseurMaintenance(lireReleve, { instant })
  const age = Date.parse(instant) - Date.parse(releve?.date)
  const valide = Number.isFinite(age) && age >= 0 && age <= 7 * 86400000
  return { ...inventorierDependances(manifeste, verrou, valide ? releve : null), controleAu: instant, node: process.versions.node,
    statutReleve: valide ? 'disponible' : !lireReleve ? 'fournisseur_absent' : releve ? 'releve_perime_ou_invalide' : 'releve_indisponible' }
}

export function creerRoutesMaintenance({ origine, lireContexte, ouvrirStockage, horloge, json, erreur, lireObjet,
  ouvrirPool = sansPort, revisionDeployee, identite, ports = {}, lectureSeule }) {
  async function rapport(contexte, pool, instant, controles = {}) {
    const [lecture, parametres, mesuresServices, mesureStockage, etatAlertes, preuvesSauvegardes, postgresLocal] = await Promise.all([
      disponible(async () => lireIndicateursStockage(await ouvrirStockage(), { ...contexte, maintenant: instant, rapportMaintenance: true })),
      pool && disponible(() => lireParametresMaintenance(pool)),
      pool && disponible(() => lireControlesMaintenance(pool)),
      releverFournisseurMaintenance(ports.lireQuota, { instant }), releverFournisseurMaintenance(ports.lireAlertes, { instant }),
      releverFournisseurMaintenance(ports.lirePreuvesSauvegardes, { instant }),
      identite?.environnement === 'local' && pool && releverFournisseurMaintenance(async () =>
        (await pool.query('SELECT 1 AS preuve')).rows[0]?.preuve === 1, { instant })
    ])
    if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
    return json(200, creerRapportMaintenance({ lecture, instant, sha: revisionDeployee, ...identite,
      parametres, mesuresServices, mesureStockage, etatAlertes, releveVersions: mesuresServices?.releveVersions, ...controles,
      postgresLocal, servicesConfigures: Object.keys(ports.sondes ?? {}).filter(id => typeof ports.sondes[id] === 'function'),
      releveVersionsConfigure: typeof ports.lireReleveVersions === 'function',
      testMailDisponible: typeof ports.envoyerTestMail === 'function',
      preuvesSauvegardes: { ...preuvesSauvegardes, ...controles.preuvesSauvegardes } }))
  }

  return async (request, url) => {
    const action = url.pathname.slice(racineMaintenance.length)
    const methodes = { '': ['GET'], '/archives': ['GET'], '/nettoyage': ['GET', 'POST'], '/parametres': ['GET', 'PUT'],
      '/verifier': ['POST'], '/email-test': ['POST'], '/politique-alertes': ['GET', 'PUT'] }
    if (url.search || !Object.hasOwn(methodes, action)) return erreur(404, 'INTROUVABLE')
    if (!methodes[action].includes(request.method)) return erreur(405, 'METHODE_REFUSEE')
    if (request.headers.get('sec-fetch-site') === 'cross-site' ||
      (request.method !== 'GET' && request.headers.get('origin') !== origine)) return erreur(403, 'ORIGINE_REFUSEE')
    const contexte = await lireContexte(request.headers)
    if (!await contexte?.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
    const instant = horloge()
    const pool = await disponible(ouvrirPool)
    if (action === '/nettoyage' && (ports.apercuNettoyage || ports.nettoyageManuel)) {
      if (request.method === 'GET') {
        const plan = await apercuNettoyageManuel(await ouvrirStockage(), ports.journalNettoyage, instant)
        if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
        return json(200, { ...plan, executable: !lectureSeule && ports.nettoyageManuel === true })
      }
      if (lectureSeule || !ports.nettoyageManuel) return erreur(503, 'NETTOYAGE_NON_CONFIGURE')
      if (!await contexte.autoriserMaintenance({ fraiche: true })) return erreur(403, 'PREUVE_COMPTE_ANCIENNE')
      const entree = await lireObjet(request, ['instant', 'revision', 'confirmer'], 512)
      if (entree?.confirmer !== true || !instantValide(entree.instant) || !/^[a-f0-9]{64}$/.test(entree.revision ?? '')) {
        return erreur(400, 'INTENTION_INVALIDE')
      }
      try {
        return json(200, await nettoyerManuellement(await ouvrirStockage(), ports.journalNettoyage, {
          ...entree, maintenant: instant, autoriser: () => contexte.autoriserMaintenance({ fraiche: true })
        }))
      } catch (echec) {
        if (['PLAN_NETTOYAGE_MODIFIE', 'ETAG_CONFLIT'].includes(echec?.code)) return erreur(409, 'PLAN_NETTOYAGE_MODIFIE')
        if (echec?.code === 'NETTOYAGE_NON_AUTORISE') return erreur(403, 'ACCES_REFUSE')
        return erreur(503, 'NETTOYAGE_A_VERIFIER')
      }
    }
    if (action === '/nettoyage' && request.method !== 'GET') return erreur(503, 'NETTOYAGE_NON_CONFIGURE')
    if (action === '/archives' || action === '/nettoyage') {
      const stockage = await ouvrirStockage()
      const lecture = action === '/archives' ? simulerConservation((await lireCatalogueOrigine(stockage)).catalogue, instant) :
        await preparerNettoyageMaintenance(stockage, instant)
      if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
      if (action === '/archives') return json(200, lecture)
      const { candidats, nb, octets, revision } = lecture
      return json(200, { candidats, nb, octets, revision, executable: false })
    }
    if (action === '/parametres') {
      if (!pool) return erreur(503, 'PARAMETRES_MAINTENANCE_NON_CONFIGURES')
      if (request.method === 'GET') {
        const parametres = await disponible(() => lireParametresMaintenance(pool))
        if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
        return parametres ? json(200, parametres) : erreur(503, 'PARAMETRES_MAINTENANCE_NON_CONFIGURES')
      }
      const entree = await lireObjet(request, ['revision', 'destinataires', 'budgetOctets', 'seuils'])
      const valides = normaliserParametresMaintenance(entree)
      if (!valides) return erreur(400, 'PARAMETRES_MAINTENANCE_INVALIDES')
      if (!await contexte.autoriserMaintenance({ fraiche: true })) return erreur(403, 'PREUVE_COMPTE_ANCIENNE')
      const resultat = await modifierParametresMaintenance(pool, valides, contexte.acteur)
      return resultat ? json(200, resultat) : erreur(409, 'PARAMETRES_MODIFIES')
    }
    if (action === '/politique-alertes') {
      if (!pool) return erreur(503, 'POLITIQUE_ALERTES_INDISPONIBLE')
      if (request.method === 'GET') {
        const politique = await disponible(() => lirePolitiqueAlertes(pool, instant))
        if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
        return politique ? json(200, politique) : erreur(503, 'POLITIQUE_ALERTES_INDISPONIBLE')
      }
      const entree = await lireObjet(request, ['revision', 'suspendu', 'jour', 'mois', 'essais'])
      const commande = lireCommandeAlertes(entree)
      if (!commande) return erreur(400, 'POLITIQUE_ALERTES_INVALIDE')
      // L’arrêt seul doit rester utilisable même lorsque la preuve récente a expiré.
      const estArret = commande.suspendu && commande.jour === undefined
      if (!await contexte.autoriserMaintenance(estArret ? undefined : { fraiche: true })) {
        return erreur(403, estArret ? 'ACCES_REFUSE' : 'PREUVE_COMPTE_ANCIENNE')
      }
      const resultat = await disponible(() => modifierPolitiqueAlertes(pool, commande, contexte.acteur, instant))
      if (resultat === null) return erreur(503, 'POLITIQUE_ALERTES_INDISPONIBLE')
      return resultat ? json(200, { enregistre: true }) : erreur(409, 'POLITIQUE_ALERTES_NON_ATTESTEE_OU_MODIFIEE')
    }
    if (action === '/email-test') {
      const test = await lireObjet(request, ['confirmer', 'adresse'])
      if (test?.confirmer !== true || typeof test.adresse !== 'string') return erreur(400, 'CONFIRMATION_REQUISE')
      if (!await contexte.autoriserMaintenance({ fraiche: true })) return erreur(403, 'PREUVE_COMPTE_ANCIENNE')
      if (!ports.envoyerTestMail || !pool) return erreur(503, 'TRANSPORT_TECHNIQUE_NON_CONFIGURE')
      const adresse = test.adresse.trim().toLowerCase()
      const parametres = await disponible(() => lireParametresMaintenance(pool))
      if (adresse !== ports.destinataireTestMail || !parametres?.destinataires.some(item => item.adresse === adresse)) {
        return erreur(400, 'DESTINATAIRE_TEST_NON_AUTORISE')
      }
      if (!await contexte.autoriserMaintenance({ fraiche: true })) return erreur(403, 'PREUVE_COMPTE_ANCIENNE')
      const resultat = await disponible(() => ports.envoyerTestMail(adresse, instant))
      return resultat?.accepte === true ? json(202, { accepte: true }) : erreur(502, 'ENVOI_TEST_NON_CONFIRME')
    }
    if (action === '/verifier') {
      const intention = await lireObjet(request, ['cible'])
      if (!['services','misesAJour','sauvegardes'].includes(intention?.cible)) return erreur(400, 'INTENTION_INVALIDE')
      if (intention.cible === 'misesAJour') {
        const inventaire = await disponible(() => ouvrirInventaireVersions(instant, ports.lireReleveVersions))
        if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
        const releveVersions = pool && inventaire ? await conserverInventaireMaintenance(pool, inventaire) :
          inventaire ?? { controleAu: instant, statutReleve: 'inventaire_indisponible' }
        return rapport(contexte, pool, instant, { releveVersions })
      }
      if (intention.cible === 'sauvegardes') return rapport(contexte, pool, instant, {
        preuvesSauvegardes: await releverFournisseurMaintenance(ports.verifierSauvegardes, { instant })
      })
      if (pool) {
        const releves = await collecterServicesMaintenance(ports.sondes, instant)
        if (!await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
        if (Object.keys(releves).length) await enregistrerControlesMaintenance(pool, { releves, instant, acteur: contexte.acteur })
      }
    }
    return rapport(contexte, pool, instant)
  }
}
