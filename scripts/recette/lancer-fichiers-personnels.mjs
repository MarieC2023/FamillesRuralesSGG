import { lancerRecetteLocale } from '../../tests/integration/lancer-recette-locale.mjs'
import { creerValidateurFichiersPersonnels } from '../documents/validateur-fichiers-personnels.mjs'

import { ouvrirQualificationPdf } from '../documents/qualifier-rendu-pdf-windows.mjs'
import { creerCompositionLocale } from '../../tests/integration/composition-locale.mjs'
import { ouvrirPoolPostgresLocal } from '../../tests/integration/ouvrir-pool-preparations-local.mjs'
import { creerCompositionPersistanteLocale } from '../../tests/integration/composition-persistante-locale.mjs'
import { creerDepotPdfLocal } from '../../tests/integration/depot-pdf-local.mjs'

const role = process.argv[2] ?? 'ADMIN'
const rendu = process.argv[3] === '--rendu'
const metier = rendu || process.argv[3] === '--metier'
const qualification = rendu ? await ouvrirQualificationPdf() : undefined
const deposerPdfLocal = qualification ? creerDepotPdfLocal(qualification) : undefined
const persistant = process.argv.includes('--persistant')
if (persistant && !qualification) throw new Error('Associez --persistant et --rendu')
const pool = persistant ? ouvrirPoolPostgresLocal() : null
const compositionLocale = pool ? creerCompositionPersistanteLocale(qualification,pool) :
  qualification ? creerCompositionLocale(qualification) : undefined
if (!['ADMIN','MANAGER'].includes(role) && !(rendu && role==='SUPER_ADMIN')) {
  throw new Error('Choisissez ADMIN, MANAGER ou SUPER_ADMIN avec --rendu')
}
const port = persistant ? 0 : role === 'SUPER_ADMIN' ? 5199 : (role === 'ADMIN' ? 5193 : 5194) + (rendu ? 4 : metier ? 2 : 0)
const validateurFichier = await creerValidateurFichiersPersonnels()
if (pool) {
  await compositionLocale.purger()
  setInterval(() => {
    compositionLocale.purger().catch(() => console.error('PREPARATIONS_PURGE_INDISPONIBLE'))
  },60_000).unref()
}
const { origine } = await lancerRecetteLocale({
  role, port, exigerVisuel: metier, deposerPdfLocal, compositionLocale, modeCatalogue: 'v3', cataloguePublic: true, titresMetier: true, pdfHistoriques: true,
  horloge: () => new Date().toISOString(), validateurFichier
})
console.log(origine)
