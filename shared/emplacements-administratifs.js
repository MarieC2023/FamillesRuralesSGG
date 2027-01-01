// Inventaire des liens de la référence publique e81cfd7, dans leur ordre d’affichage.
export const pagesAdministratives = [
  {
    "route": "/",
    "titre": "Accueil",
    "liens": [
      {
        "slot": "dossier-inscription",
        "fichier": "DossierInscription.pdf",
        "label": "Dossier d’inscription"
      },
      {
        "slot": "fiche-sanitaire",
        "fichier": "FicheSanitaire.pdf",
        "label": "Fiche sanitaire"
      },
      {
        "slot": "bulletin-cantine",
        "fichier": "BulletinInscriptionCantine.pdf",
        "label": "Bulletin d’inscription cantine"
      },
      {
        "slot": "reglement-restauration",
        "fichier": "ReglementInterieur.pdf",
        "label": "Règlement intérieur"
      }
    ]
  },
  {
    "route": "/AccueilDeLoisirs",
    "titre": "Accueil de loisirs",
    "liens": [
      {
        "slot": "coupon-inscription",
        "fichier": "CouponInscription.pdf",
        "label": "👉 Coupon d'inscription pour les Vacances de la Toussaint 📝"
      },
      {
        "slot": "dossier-inscription",
        "fichier": "DossierInscription.pdf",
        "label": "Dossier d’inscription"
      },
      {
        "slot": "fiche-sanitaire",
        "fichier": "FicheSanitaire.pdf",
        "label": "Fiche sanitaire"
      },
      {
        "slot": "reglement-centre",
        "fichier": "ReglementInterieurCentre.pdf",
        "label": "Règlement intérieur de l'accueil de loisirs"
      }
    ]
  },
  {
    "route": "/Periscolaire",
    "titre": "Périscolaire",
    "liens": [
      {
        "slot": "dossier-inscription",
        "fichier": "DossierInscription.pdf",
        "label": "Dossier d’inscription"
      },
      {
        "slot": "fiche-sanitaire",
        "fichier": "FicheSanitaire.pdf",
        "label": "Fiche sanitaire"
      },
      {
        "slot": "reglement-centre",
        "fichier": "ReglementInterieurCentre.pdf",
        "label": "Règlement intérieur de l'accueil périscolaire"
      }
    ]
  },
  {
    "route": "/RestaurantScolaire",
    "titre": "Restaurant scolaire",
    "liens": [
      {
        "slot": "formulaire-adhesion",
        "fichier": "FormulaireAdhesionFamillesRurales.pdf",
        "label": "Formulaire d'adhésion à l'association Familles Rurales"
      },
      {
        "slot": "bulletin-cantine",
        "fichier": "BulletinInscriptionCantine.pdf",
        "label": "Bulletin d’inscription cantine"
      },
      {
        "slot": "reglement-restauration",
        "fichier": "ReglementInterieur.pdf",
        "label": "Règlement intérieur"
      },
      {
        "slot": "regles-vie",
        "fichier": "RegleDeVie.pdf",
        "label": "Règles de vie"
      },
      {
        "slot": "droit-image",
        "fichier": "DroitALimage.pdf",
        "label": "Droit à l'image"
      }
    ]
  }
]

const liensHistoriques = new Map()
for (const { liens } of pagesAdministratives) {
  for (const lien of liens) {
    if (!liensHistoriques.has(lien.slot)) liensHistoriques.set(lien.slot, lien)
  }
}

export function fichierAdministratifHistorique(slot) {
  return liensHistoriques.get(slot)?.fichier
}

export function libelleLienAdministratif(lien, titrePublie) {
  const titreInitial = liensHistoriques.get(lien.slot)?.label
  return !titrePublie || titrePublie === titreInitial ? lien.label : titrePublie
}

const parAlias = new Map(Array.from(liensHistoriques.values(), lien => ['/docs/' + lien.fichier, lien.slot]))

export function liensAdministratifsPublies(liens, publications) {
  if (!publications) return liens
  const titres = new Map(publications.map(publication => [publication.alias, publication.title]))
  return liens.flatMap(lien => {
    const slot = parAlias.get(lien.href)
    if (!slot) return [lien]
    if (!titres.has(lien.href)) return []
    return [{ ...lien, label: libelleLienAdministratif({ ...lien, slot }, titres.get(lien.href)) }]
  })
}
