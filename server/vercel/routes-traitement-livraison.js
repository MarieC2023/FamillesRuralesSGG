const chemin = /^\/api\/admin\/(?:documents\/[\da-f-]+\/(?:fichier|depot-direct|finaliser-depot-direct|composer-local(?:\/[\da-f-]+\/\d+)?)|apercu-visuel|apercu-alias|equipe|benevoles\/image)$/
export const estRouteTraitementLivraison = pathname => chemin.test(pathname)
export const cheminMesureLivraison = '/api/mesurer-pdf/court'
