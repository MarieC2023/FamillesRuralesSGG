import { creerCompositionPersistante } from '../documents/composition-persistante.js'
import { creerDepotPdfLocal } from '../documents/depot-pdf.js'
import { creerPortSqlPostgresJs } from '../../scripts/auth/runtime-postgres-js.js'
import { lireOptionsPostgresPreview } from './auth-preview.js'

export function preparerPortsPdfPreview({ env, cible, postgres, qualifierPdf }) {
  if (typeof qualifierPdf !== 'function' || typeof qualifierPdf.validerFichier !== 'function' ||
      !/^[a-f0-9]{64}$/.test(qualifierPdf.profilRendu) || typeof postgres !== 'function') {
    throw new Error('PORTS_PDF_PREVIEW_NON_QUALIFIES')
  }
  let composition
  return {
    validerFichier: qualifierPdf.validerFichier,
    deposerPdfLocal: creerDepotPdfLocal(qualifierPdf),
    ouvrirComposition() {
      if (!composition) {
        const options = lireOptionsPostgresPreview(cible, 'pooler', env.FR_PREPARATION_DATABASE_URL, 'fr_recette_preparation')
        const pool = creerPortSqlPostgresJs(postgres({ ...options, max: 1 }))
        composition = creerCompositionPersistante(qualifierPdf, pool)
      }
      return composition
    },
  }
}
