import process from 'node:process'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { verifierEnveloppePdf } from './enveloppe-pdf.js'

const executer = promisify(execFile)
const script = chemin => fileURLToPath(new URL('../../scripts/documents/' + chemin, import.meta.url))

export async function sonderCapacitePdf() {
  const plafond = await verifierEnveloppePdf()
  const argumentsSonde = ['-I', '-B', script('sonde-capacite-pdf.py'), process.execPath,
    script('borner-processus-pdf.py'), script('sonde-capacite-worker.mjs')]
  const { stdout } = await executer('/usr/bin/python3', argumentsSonde, {
    timeout: 6000, killSignal: 'SIGKILL', maxBuffer: 256
  })
  if (stdout !== 'LIMITES_ET_FIN_ATTESTEES\n') throw new Error('CAPACITE_PROCESSUS_NON_ATTESTEE')
  return plafond
}
