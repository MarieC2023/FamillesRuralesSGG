const libellesPublication = {
  nouveau: ['Publier maintenant', 'Programmer la publication'],
  brouillon: ['Publier maintenant', 'Programmer la publication'],
  enLigne: ['Publier les modifications', 'Programmer la nouvelle version'],
  programme: ['Enregistrer les modifications', 'Enregistrer les modifications'],
  expire: ['Republier', 'Programmer la publication']
}

export function actionsEditeur({ document, historique, programmer, periodeModifiee, saisieModifiee, fichierDisponible,
  debut, permanent, peutModifier, peutPublier, verrouille, depotInvalide }) {
  const etat = document.programme ? 'programme' : document.publie || historique ? 'enLigne' :
    document.expire || document.retire ? 'expire' : document.id ? 'brouillon' : 'nouveau'
  const programmation = etat === 'programme' || Boolean(programmer)
  const changements = saisieModifiee || periodeModifiee ||
    (etat === 'programme' ? document.brouillonDiffereDuProgramme : document.brouillonDistinct)
  const actions = []
  if (peutModifier && etat !== 'nouveau' && saisieModifiee && !depotInvalide) {
    actions.push({ id: 'brouillon', libelle: 'Enregistrer en brouillon', type: 'submit' })
  }
  if (document.id && !document.trashedAt) {
    if (peutPublier) {
      if (document.versionPrecedente) actions.push({ id: 'recuperer_version', libelle: 'Récupérer la version précédente',
        detail: document.versionPrecedente })
      if (document.verificationARevoir) actions.push({ id: 'confirmer_validite', libelle: 'Confirmer la validité' })
      if (document.publicationFuture || document.programme) {
        actions.push({ id: 'annuler_programmation', libelle: 'Annuler la programmation', destructif: true })
      }
      if (document.publie && !permanent) {
        actions.push({ id: 'retirer', libelle: 'Retirer le document du site', destructif: true })
      }
      if ((document.publie || document.programme) && document.brouillonDistinct) {
        actions.push({ id: 'abandonner_brouillon', libelle: 'Abandonner le brouillon', destructif: true })
      }
      if (!permanent && !document.publie && !document.publicationFuture && !document.programme) {
        const libelle = document.expire || document.retire ? 'Placer le document en corbeille' : 'Placer le brouillon en corbeille'
        actions.push({ id: 'mettre_corbeille', libelle, destructif: true })
      }
    }
  }

  return {
    actions,
    enregistrerNouveau: peutModifier && etat === 'nouveau',
    peutPrevisualiser: Boolean(peutModifier && fichierDisponible && !verrouille),
    principale: peutPublier ? {
      id: programmation ? 'programmer' : 'publier',
      libelle: libellesPublication[etat][Number(programmation)],
      desactive: Boolean(verrouille || !fichierDisponible || (programmation && !debut) ||
        (['programme', 'enLigne'].includes(etat) && !changements))
    } : null
  }
}
