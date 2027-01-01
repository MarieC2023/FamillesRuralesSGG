import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertirPages } from '../../shared/conversion-documentaire.js'

const pages = [{ fichier: 'pdf', numero: 2 }, { fichier: 'photo', numero: 1 }, { fichier: 'pdf', numero: 1 }]
const limites = { pixelsPage: 8_000_000, pixelsDossier: 32_000_000, octetsDerives: 20_000_000 }

function port(traces, dimensions = { largeur: 100, hauteur: 50 }) {
  return async fichier => {
    traces.push('ouvre ' + fichier)
    return {
      async dimensions() { return dimensions },
      async rendre(numero, reglage) {
        traces.push([fichier, numero, reglage.sansPerte])
        return new Blob(['image synthétique'], { type: 'image/webp' })
      },
      async fermer() { traces.push('ferme ' + fichier) }
    }
  }
}

test('la conversion garde les ordres choisis et ne décode qu’un original à la fois', async () => {
  const traces = []
  const resultats = await convertirPages(pages, 'allergenes', {
    ouvrir: port(traces), limites, signal: new AbortController().signal
  })
  assert.deepEqual(resultats.map(({ fichier, numero }) => ({ fichier, numero })), pages)
  assert.deepEqual(traces, [
    'ouvre pdf', ['pdf', 2, true], ['pdf', 1, true], 'ferme pdf',
    'ouvre photo', ['photo', 1, true], 'ferme photo'
  ])
})

test('le plafond coupe avant rendu et l’interruption ne retourne aucun résultat partiel', async () => {
  const traces = []
  await assert.rejects(convertirPages(pages, 'planning', {
    ouvrir: port(traces, { largeur: 4000, hauteur: 3000 }), limites, signal: new AbortController().signal
  }), /DIMENSIONS_CONVERSION_DEPASSEES/)
  assert.deepEqual(traces, ['ouvre pdf', 'ferme pdf'])
  traces.length = 0
  const controleur = new AbortController()
  await assert.rejects(convertirPages(pages, 'menu', {
    ouvrir: port(traces), limites, signal: controleur.signal, progression() { controleur.abort() }
  }), { name: 'AbortError' })
  assert.deepEqual(traces, ['ouvre pdf', ['pdf', 2, undefined], 'ferme pdf'])
})
