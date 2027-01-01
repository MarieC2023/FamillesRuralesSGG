import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertirPages } from '../../shared/conversion-documentaire.js'
import { creerPortConversion } from '../../src/admin/documents/port-conversion.js'

test('le port PDF envoie au codec un PNG et libère page, Canvas et document', async () => {
  const traces = []
  const toile = {
    width: 0, height: 0,
    getContext: () => ({}),
    toBlob(rendre, type) { rendre(new Blob(['fixture'], { type })) }
  }
  const ouvrir = creerPortConversion({
    creerCanvas: () => toile,
    async encoderWebpSansPerte(png) {
      traces.push(png.type)
      return new Blob(['fixture'], { type: 'image/webp' })
    },
    getDocument(options) {
      assert.equal(options.isEvalSupported, false)
      assert.equal(options.enableXfa, false)
      return {
        async destroy() { traces.push('document') },
        promise: Promise.resolve({
          async getPage(numero) {
            assert.equal(numero, 2)
            return {
              getViewport({ scale }) { return { width: 12 * scale, height: 22 * scale } },
              render(choix) {
                assert.equal(choix.annotationMode, 0)
                assert.equal(toile.width, 24)
                assert.equal(toile.height, 44)
                return { promise: Promise.resolve() }
              },
              cleanup() { traces.push('page') }
            }
          }
        })
      }
    }
  })
  const fichier = new Blob(['PDF fixture'], { type: 'application/pdf' })
  const [sortie] = await convertirPages([{ fichier, numero: 2 }], 'allergenes', {
    ouvrir, signal: new AbortController().signal,
    limites: { pixelsPage: 8_000_000, pixelsDossier: 32_000_000, octetsDerives: 20_000_000 }
  })
  assert.equal(sortie.blob.type, 'image/webp')
  assert.deepEqual(traces, ['image/png', 'page', 'document'])
  assert.deepEqual([toile.width, toile.height], [0, 0])
})

test('interrompre le chargement ferme le décodeur PDF une seule fois', async () => {
  const controleur = new AbortController()
  let fermer = 0, interrompre
  const pilotePret = Promise.withResolvers()
  const ouvrir = creerPortConversion({
    getDocument() {
      const promise = new Promise((_, reject) => { interrompre = reject })
      pilotePret.resolve()
      return { promise, async destroy() { fermer++; interrompre(Error('lecture interrompue')) } }
    }
  })
  const fichier = new Blob(['PDF fixture'], { type: 'application/pdf' })
  const conversion = convertirPages([{ fichier, numero: 1 }], 'planning', {
    ouvrir, signal: controleur.signal,
    limites: { pixelsPage: 8_000_000, pixelsDossier: 32_000_000, octetsDerives: 20_000_000 }
  })
  await pilotePret.promise
  controleur.abort()
  await assert.rejects(conversion, { name: 'AbortError' })
  assert.equal(fermer, 1)
})
