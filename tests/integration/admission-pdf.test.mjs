import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerAdmissionPdfPostgres } from '../../server/vercel/admission-pdf.js'
import { verifierEnveloppePdf } from '../../server/vercel/enveloppe-pdf.js'

const potentiel = { action: 'court', expiration: Date.now() + 100_000 }
const admission = query => creerAdmissionPdfPostgres({
  pool: { async connect() { return { query, release() {} } } },
  revision: 'a'.repeat(40), deploiement: 'dpl_Synthetique123456'
})

test('la panne ou le refus à la réservation ne lance aucun traitement', async () => {
  for (const panne of [false, true]) {
    const reserver = admission(async texte => {
      if (texte.includes('.reserver(')) {
        if (panne) throw new Error('connexion perdue')
        return { rows: [{ acquis: false }] }
      }
    })
    await assert.rejects(reserver(potentiel, () => assert.fail()), /connexion perdue|ADMISSION_PDF_REFUSEE/)
  }
})

test('la libération exige une confirmation de fin même en cas d’erreur métier', async () => {
  for (const termine of [false, true]) {
    let nonce
    let libere = 0
    const reserver = admission(async (texte, args) => {
      if (texte.includes('.reserver(')) {
        nonce = args[3]
        return { rows: [{ acquis: true }] }
      }
      if (texte.includes('.liberer(')) {
        libere++
        assert.equal(args[2], nonce)
        return { rows: [{ liberee: true }] }
      }
    })
    await assert.rejects(reserver(potentiel, async fin => {
      if (termine) fin()
      throw new Error('arret du traitement')
    }), /arret du traitement/)
    assert.equal(libere, Number(termine))
  }
})

test('une libération perdue ne renvoie pas de résultat ni de tentative automatique', async () => {
  let liberations = 0
  const reserver = admission(async texte => {
    if (texte.includes('.reserver(')) return { rows: [{ acquis: true }] }
    if (texte.includes('.liberer(')) {
      liberations++
      throw new Error('connexion perdue')
    }
  })
  await assert.rejects(reserver(potentiel, async fin => { fin(); return 'resultat' }), /connexion perdue/)
  assert.equal(liberations, 1)
})

test('le profil refuse un autre montage, le swap, un socle haut et un plafond worker illisible', async () => {
  const valeurs = new Map([
    ['/proc/self/cgroup', '0::/'],
    ['/proc/self/mountinfo', '0 0 0:0 / /sys/fs/cgroup ro - cgroup2 cgroup rw'],
    ['/sys/fs/cgroup/memory.max', '2147483648'],
    ['/sys/fs/cgroup/memory.swap.max', '0'],
    ['/sys/fs/cgroup/memory.current', '167772160'],
    ['/proc/self/limits', ['Max address space 1207959552 1207959552 bytes',
      'Max cpu time 30 30 seconds', 'Max file size 33554432 33554432 bytes',
      'Max open files 128 128 files', 'Max core file size 0 0 bytes'].join('\n')]
  ])
  const lire = async chemin => valeurs.get(chemin)
  assert.equal(await verifierEnveloppePdf({ lire }), 2147483648)
  assert.equal(await verifierEnveloppePdf({ lire, worker: true }), 2147483648)
  for (const [cle, valeur, worker] of [
    ['/proc/self/cgroup', '0::/autre', false],
    ['/sys/fs/cgroup/memory.swap.max', '1024', false],
    ['/sys/fs/cgroup/memory.current', '202000000', false],
    ['/proc/self/limits', 'Max address space unlimited unlimited bytes', true]
  ]) {
    const original = valeurs.get(cle)
    valeurs.set(cle, valeur)
    await assert.rejects(verifierEnveloppePdf({ lire, worker }), /ISOLATION_MEMOIRE_REQUISE/)
    valeurs.set(cle, original)
  }
})
