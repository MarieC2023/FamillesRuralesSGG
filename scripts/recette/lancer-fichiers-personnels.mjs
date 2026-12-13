import { lancerRecetteLocale } from '../../tests/integration/lancer-recette-locale.mjs'
import { creerValidateurFichiersPersonnels } from '../documents/validateur-fichiers-personnels.mjs'

import { ouvrirQualificationPdf } from '../documents/qualifier-rendu-pdf-windows.mjs'
import { creerDepotPdfLocal } from '../../tests/integration/depot-pdf-local.mjs'

const role = process.argv[2] ?? 'ADMIN'
const rendu = process.argv[3] === '--rendu'
const metier = rendu || process.argv[3] === '--metier'
const deposerPdfLocal = rendu ? creerDepotPdfLocal(await ouvrirQualificationPdf()) : undefined
if (!['ADMIN', 'MANAGER'].includes(role)) throw new Error('Choisissez ADMIN ou MANAGER')
const validateurFichier = await creerValidateurFichiersPersonnels()
const { origine } = await lancerRecetteLocale({
  role, port: (role === 'ADMIN' ? 5193 : 5194) + (rendu ? 4 : metier ? 2 : 0), exigerVisuel: metier, deposerPdfLocal, modeCatalogue: 'v3', cataloguePublic: true, titresMetier: true, pdfHistoriques: true,
  horloge: () => new Date().toISOString(), validateurFichier
})
console.log(origine)
