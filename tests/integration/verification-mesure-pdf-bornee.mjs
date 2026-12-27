import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { mesurerMemoirePdf, verifierEnveloppePdf } from '../../server/vercel/enveloppe-pdf.js'
import { verifierCodecPreview } from '../../server/vercel/codecs-qualification.js'
import { verifierPaquetPdfPreview } from '../../server/vercel/paquet-qualification-pdf.js'
import { tmpdir } from 'node:os'
import { lancerMesure } from '../../scripts/documents/route-mesure-pdf-preview.mjs'

const dossier = process.argv[2]
assert(dossier)
const paquet = await verifierPaquetPdfPreview(dirname(dossier))
const codec = await verifierCodecPreview(join(dirname(dirname(dossier)), 'codec/node_modules'))
console.log(JSON.stringify({ paquet, codec, totalNatif: paquet.octets + codec }))
if (process.argv[3] === '--refus-cgroup') {
  await assert.rejects(lancerMesure({ dossier, fichier: 'annexe-synthetique.pdf',
    bornerProcessus: true, verifierCodecs: true }), /ISOLATION_MEMOIRE_REQUISE/)
  console.log('REFUS_CGROUP_OK')
  process.exit(0)
}
const fichiers = () => readdir(tmpdir()).then(noms => noms.filter(nom => nom.startsWith('fr-mesure-pdf-')).sort())
const avant = await fichiers()
const enveloppeVercel = process.argv[3] === '--profil-processus'
const lire = async (chemin, encodage) => {
  const contenu = await readFile(chemin, encodage)
  if (chemin.includes('memory.')) console.log(JSON.stringify({ prevol: chemin.split('/').at(-1), valeur: contenu.trim() }))
  return contenu
}
const plafond = enveloppeVercel ? await verifierEnveloppePdf({ lire }) : 512 * 1024 * 1024
let fins = 0
const confirmerFin = () => { fins++ }
try {
  const mesure = await lancerMesure({ dossier, fichier: 'annexe-synthetique.pdf',
    bornerProcessus: true, verifierCodecs: true, enveloppeVercel, confirmerFin })
  assert.equal(mesure.sorties.length, 1)
  assert(mesure.picCgroupOctets > 0 && mesure.picCgroupOctets <= plafond)
  console.log(JSON.stringify({ cas: 'court', page: mesure.sorties[0], pic: mesure.picCgroupOctets, phases: mesure.memoire,
    apresNettoyage: enveloppeVercel ? await mesurerMemoirePdf() : undefined }))
  for (const [fichier, pages] of [['pages-distinctes.pdf', 4], ['programme-synthetique-152.pdf', 4]]) {
    const resultat = await lancerMesure({ dossier, fichier, bornerProcessus: true, enveloppeVercel, confirmerFin })
    assert.equal(resultat.sorties.length, pages)
    assert(resultat.picCgroupOctets > 0 && resultat.picCgroupOctets <= plafond)
    console.log(JSON.stringify({ cas: fichier, pages, pic: resultat.picCgroupOctets }))
  }
  const duree = await lancerMesure({ dossier, fichier: 'pages-distinctes.pdf', essai: 'temps', bornerProcessus: true, enveloppeVercel, confirmerFin })
  assert.deepEqual(duree, { arret: 'BUDGET_DUREE' })
  assert.equal(fins, 4)
} finally {
  assert.deepEqual(await fichiers(), avant)
}
