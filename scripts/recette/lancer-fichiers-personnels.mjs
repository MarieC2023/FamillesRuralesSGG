import { lancerRecetteLocale } from '../../tests/integration/lancer-recette-locale.mjs'
import { creerValidateurFichiersPersonnels } from '../documents/validateur-fichiers-personnels.mjs'

import { ouvrirQualificationPdf } from '../documents/qualifier-rendu-pdf-windows.mjs'
import { creerCompositionLocale } from '../../tests/integration/composition-locale.mjs'
import { creerDepotPdfLocal } from '../../tests/integration/depot-pdf-local.mjs'

const role = process.argv[2] ?? 'ADMIN'
const rendu = process.argv[3] === '--rendu'
const metier = rendu || process.argv[3] === '--metier'
const qualification = rendu ? await ouvrirQualificationPdf() : undefined
const deposerPdfLocal = qualification ? creerDepotPdfLocal(qualification) : undefined
const compositionLocale = qualification ? creerCompositionLocale(qualification) : undefined
if (!['ADMIN','MANAGER'].includes(role) && !(rendu && role==='SUPER_ADMIN')) {
  throw new Error('Choisissez ADMIN, MANAGER ou SUPER_ADMIN avec --rendu')
}
const port = role === 'SUPER_ADMIN' ? 5199 : (role === 'ADMIN' ? 5193 : 5194) + (rendu ? 4 : metier ? 2 : 0)
const validateurFichier = await creerValidateurFichiersPersonnels()
const { origine } = await lancerRecetteLocale({
  role, port, exigerVisuel: metier, deposerPdfLocal, compositionLocale, modeCatalogue: 'v3', cataloguePublic: true, titresMetier: true, pdfHistoriques: true,
  horloge: () => new Date().toISOString(), validateurFichier
})
console.log(origine)
