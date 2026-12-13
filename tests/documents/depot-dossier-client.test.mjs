import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparerDepotDossier } from '../../src/admin/documents/depot-dossier.js'

const PDF = 'application/pdf'
const WEBP = 'image/webp'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const document = { id: 'brouillon', version: 3, category: 'loisirs.vacances', slot: null }
const plafonds = { fichiers: 6, pagesPdf: 6, fichiersDirects: 12, octetsDossier: 1000,
  octetsParType: { [PDF]: 100, [WEBP]: 100, [DOCX]: 100 } }
const limitesConversion = { pixelsPage: 1000, pixelsDossier: 4000, octetsDerives: 100 }

function fixture() {
  let index = 0
  const actions = []
  const source = {
    creerOperation: () => ({ id: 'op-' + ++index, fileId: 'f-' + index }),
    async reserverDepotDirect(cible, meta, operation) { actions.push(['reserve', cible, meta, operation]); return operation },
    async finaliserDepotDirect(...args) { actions.push(['finalise', ...args]); return { version: 4 } }
  }
  const transferer = async (reservation, fichier) => actions.push(['transferer', reservation, fichier])
  const ouvrir = async () => ({ dimensions: () => ({ largeur: 5, hauteur: 10 }), fermer() {},
    rendre: numero => new Blob(['page-' + numero], { type: WEBP }) })
  const pdf = new File(['PDF fictif'], 'planning.pdf', { type: PDF })
  const copie = new File(['PDF fictif'], 'copie.pdf', { type: PDF })
  const docx = new File(['DOCX fictif'], 'annexe.docx', { type: DOCX })
  const image = new File(['page-1'], 'image.webp', { type: WEBP })
  const signal = new AbortController().signal
  const choix = { document, profil: 'planning', annexes: [docx], pages: [
    { fichier: copie, numero: 2 }, { fichier: image, numero: 1 }, { fichier: pdf, numero: 1 }
  ] }
  return { actions, source, choix, signal, ports: { source, transferer, ouvrir, signal, plafonds, limitesConversion } }
}

test('la composition envoie un PDF unique, ordonne les pages, conserve le DOCX et réutilise le WebP intact', async () => {
  const { choix, ports, actions, signal } = fixture()
  const plan = await preparerDepotDossier(choix, ports)
  assert.equal(actions.length, 0)
  assert.deepEqual(await Promise.all(plan.pages.map(page => page.text())), ['page-2', 'page-1', 'page-1'])
  assert.deepEqual(await plan.envoyer(signal), { version: 4 })
  const fichiers = actions.filter(([nom]) => nom === 'transferer').map(([, , fichier]) => fichier)
  assert.equal(fichiers.length, 5)
  assert.equal(fichiers.filter(fichier => fichier.type === PDF).length, 1)
  assert.equal(fichiers.filter(fichier => fichier.type === DOCX).length, 1)
  const [, cible, commande] = actions.at(-1)
  assert.equal(cible.version, 3)
  assert.deepEqual(commande.pages, [
    { fichier: 'f-1', numero: 2, apercu: 'f-4' },
    { fichier: 'f-2', numero: 1, apercu: 'f-2' },
    { fichier: 'f-1', numero: 1, apercu: 'f-5' }
  ])
  assert.deepEqual(commande.annexes, ['f-3'])
  assert.deepEqual(commande.originauxPublics, [])
})

test('après un transfert incertain aucun doublon ni finalisation partielle ne sont tentés', async () => {
  const { choix, ports, actions, signal } = fixture()
  const plan = await preparerDepotDossier(choix, { ...ports, async transferer() { throw Error('reponse perdue') } })
  await assert.rejects(plan.envoyer(signal), /reponse perdue/)
  await assert.rejects(plan.envoyer(signal), /DEPOT_NON_REJOUABLE/)
  assert.deepEqual(actions.map(action => action[0]), ['reserve'])
})

test('une finalisation incertaine réutilise exactement les mêmes objets et la même clé', async () => {
  const { choix, ports, source, actions, signal } = fixture()
  const finaliser = source.finaliserDepotDirect
  source.finaliserDepotDirect = async (...args) => {
    const resultat = await finaliser(...args)
    if (actions.filter(([nom]) => nom === 'finalise').length === 1) throw Error('reponse perdue')
    return resultat
  }
  const plan = await preparerDepotDossier(choix, ports)
  await assert.rejects(plan.envoyer(signal), /reponse perdue/)
  assert.deepEqual(await plan.envoyer(signal), { version: 4 })
  const finalisations = actions.filter(([nom]) => nom === 'finalise')
  assert.deepEqual(finalisations[0], finalisations[1])
  assert.equal(actions.filter(([nom]) => nom === 'transferer').length, 5)
})
