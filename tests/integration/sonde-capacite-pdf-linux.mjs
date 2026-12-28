import assert from 'node:assert/strict'
import { sonderCapacitePdf } from '../../server/vercel/sonde-capacite-pdf.js'

if (process.argv[2] === 'refus') {
  await assert.rejects(sonderCapacitePdf(), /ISOLATION_MEMOIRE_REQUISE/)
  console.log('SONDE_MEMOIRE_REFUSEE')
} else {
  const plafond = await sonderCapacitePdf()
  assert(plafond > 1904 * 1024 * 1024 && plafond <= 2048 * 1024 * 1024)
  console.log('SONDE_LIMITES_ET_FIN_ATTESTEES', plafond)
}
