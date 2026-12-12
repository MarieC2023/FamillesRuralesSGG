function encoder(toile, type, qualite) {
  return new Promise((resolve, reject) => {
    toile.toBlob(blob => blob?.type === type ? resolve(blob) : reject(Error('ENCODAGE_INDISPONIBLE')), type, qualite)
  })
}

// PDF.js et le codec sans perte sont fournis par le lanceur. Aucun flux réseau et aucune UI ici.
export function creerPortConversion({ getDocument, encoderWebpSansPerte, ressourcesPdf,
  creerCanvas = () => document.createElement('canvas'), decoderImage = fichier => createImageBitmap(fichier) }) {
  async function rendre(largeur, hauteur, reglage, signal, dessiner) {
    signal.throwIfAborted()
    const toile = creerCanvas()
    toile.width = largeur
    toile.height = hauteur
    try {
      await dessiner(toile)
      signal.throwIfAborted()
      if (reglage.sansPerte) {
        const png = await encoder(toile, 'image/png')
        signal.throwIfAborted()
        return await encoderWebpSansPerte(png, signal)
      }
      return await encoder(toile, 'image/webp', reglage.qualite)
    } finally { toile.width = toile.height = 0 }
  }

  return async (fichier, signal) => {
    if (fichier.type !== 'application/pdf') {
      const image = await decoderImage(fichier)
      return {
        async dimensions() { return { largeur: image.width, hauteur: image.height } },
        rendre(_numero, options, actif) {
          return rendre(options.largeur, options.hauteur, options, actif,
            toile => toile.getContext('2d').drawImage(image, 0, 0))
        },
        fermer() { image.close() }
      }
    }
    const data = await fichier.arrayBuffer()
    signal.throwIfAborted()
    const tache = getDocument({ ...ressourcesPdf, data, isEvalSupported: false, enableXfa: false })
    let destruction
    const fermerTache = () => destruction ??= tache.destroy()
    const interrompreOuverture = () => { void fermerTache().catch(() => {}) }
    signal.addEventListener('abort', interrompreOuverture, { once: true })
    let pdf
    try {
      pdf = await tache.promise
      signal.throwIfAborted()
    } catch (echec) {
      await fermerTache()
      signal.throwIfAborted()
      throw echec
    } finally { signal.removeEventListener('abort', interrompreOuverture) }
    let page, viewport
    return {
      async dimensions(numero, reglage) {
        page = await pdf.getPage(numero)
        viewport = page.getViewport({ scale: reglage.echelle })
        return { largeur: Math.ceil(viewport.width), hauteur: Math.ceil(viewport.height) }
      },
      async rendre(_numero, options, actif) {
        try {
          return await rendre(options.largeur, options.hauteur, options, actif, async toile => {
            const rendu = page.render({ canvas: toile, canvasContext: toile.getContext('2d'), viewport, annotationMode: 0 })
            const annuler = () => rendu.cancel()
            actif.addEventListener('abort', annuler, { once: true })
            try { await rendu.promise }
            finally { actif.removeEventListener('abort', annuler) }
          })
        } finally {
          page.cleanup()
          page = undefined
        }
      },
      async fermer() {
        try { page?.cleanup() } finally { await fermerTache() }
      }
    }
  }
}
