import { lancerRecetteLocale } from '../../tests/integration/lancer-recette-locale.mjs'
import { creerValidateurFichiersPersonnels } from '../documents/validateur-fichiers-personnels.mjs'

const role = process.argv[2] ?? 'ADMIN'
const metier = process.argv[3] === '--metier'
if (!['ADMIN', 'MANAGER'].includes(role)) throw new Error('Choisissez ADMIN ou MANAGER')
const validateurFichier = await creerValidateurFichiersPersonnels()
const { origine } = await lancerRecetteLocale({
  role, port: (role === 'ADMIN' ? 5193 : 5194) + (metier ? 2 : 0), exigerVisuel: metier, modeCatalogue: 'v3', cataloguePublic: true, titresMetier: true, pdfHistoriques: true,
  horloge: () => new Date().toISOString(), validateurFichier
})
console.log(origine)
