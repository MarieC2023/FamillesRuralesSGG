const profils = new Map([
  ['planning', { echelle: 2, qualite: 0.86 }],
  ['menu', { echelle: 2, qualite: 0.90 }],
  ['allergenes', { echelle: 2, sansPerte: true }]
])

// Le port de rendu possède le décodeur et le ferme pour chaque original.
// Retourner le résultat complet en ordre d’affichage, sans effet de publication.
export async function convertirPages(pages, profil, {
  ouvrir, signal, progression = () => {}, limites
}) {
  const reglage = profils.get(profil)
  if (!reglage || !pages.length) throw Error('SELECTION_INVALIDE')
  const { pixelsPage, pixelsDossier, octetsDerives } = limites
  if (![pixelsPage, pixelsDossier, octetsDerives].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw Error('LIMITES_CONVERSION_INVALIDES')
  }
  const sources = new Map()
  for (const [index, page] of pages.entries()) {
    if (!sources.has(page.fichier)) sources.set(page.fichier, [])
    sources.get(page.fichier).push({ index, page })
  }

  const resultats = Array(pages.length)
  let pixelsTotal = 0, tailleTotale = 0, terminees = 0
  for (const [fichier, groupe] of sources) {
    signal.throwIfAborted()
    const original = await ouvrir(fichier, signal)
    try {
      for (const { index, page } of groupe) {
        signal.throwIfAborted()
        const { largeur, hauteur } = await original.dimensions(page.numero, reglage)
        const pixels = largeur * hauteur
        if (![largeur, hauteur, pixels].every(n => Number.isSafeInteger(n) && n > 0) || pixels > pixelsPage ||
          pixelsTotal + pixels > pixelsDossier) throw Error('DIMENSIONS_CONVERSION_DEPASSEES')
        pixelsTotal += pixels
        signal.throwIfAborted()
        const blob = await original.rendre(page.numero, { ...reglage, largeur, hauteur }, signal)
        signal.throwIfAborted()
        if (!(blob instanceof Blob) || blob.type !== 'image/webp' || blob.size === 0) throw Error('WEBP_INDISPONIBLE')
        tailleTotale += blob.size
        if (tailleTotale > octetsDerives) throw Error('APERCUS_TROP_VOLUMINEUX')
        resultats[index] = { fichier, numero: page.numero, blob }
        progression(++terminees, pages.length)
      }
    } finally { await original.fermer() }
  }
  signal.throwIfAborted()
  return resultats
}
