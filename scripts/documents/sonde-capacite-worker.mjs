import { verifierEnveloppePdf } from '../../server/vercel/enveloppe-pdf.js'

await verifierEnveloppePdf({ worker: true })
process.stdout.write('WORKER_BORNE\n')
// Le superviseur attend une fin signalée par le noyau, sans travail ni E/S.
setInterval(() => {}, 1000)
