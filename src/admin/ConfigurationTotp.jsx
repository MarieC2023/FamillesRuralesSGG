import { useMemo, useState } from 'react'
import encodeQR from 'qr'

export default function ConfigurationTotp({ uri, cle }) {
  const [copie, setCopie] = useState('')
  const grille = useMemo(() => {
    try { return encodeQR(uri, 'raw', { border: 4, ecc: 'medium' }) }
    catch { return null }
  }, [uri])

  async function copier() {
    try {
      await navigator.clipboard.writeText(cle)
      setCopie('Clé copiée. Après l’avoir collée dans votre application, copiez un autre texte pour la retirer du presse-papiers.')
    } catch {
      setCopie('Copie indisponible. Sélectionnez la clé pour la copier manuellement.')
    }
  }

  return <section aria-label="Associer une application d’authentification">
    <p>Ouvrez Google Authenticator, Microsoft Authenticator ou une autre application d’authentification. Ajoutez un compte en scannant ce QR code.</p>
    {grille ? <svg className="qr-auth" role="img" aria-label="QR code de configuration"
      viewBox={`0 0 ${grille.length} ${grille.length}`} shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="white" />
      <path d={grille.flatMap((ligne, y) => ligne.map((noir, x) => noir ? `M${x} ${y}h1v1h-1z` : '')).join('')} fill="black" />
    </svg> : <p role="alert">Le QR code est indisponible. Utilisez la clé de configuration ci-dessous.</p>}
    <details>
      <summary>Impossible de scanner le QR code ?</summary>
      <p>Dans votre application, choisissez la saisie manuelle et un code basé sur le temps.</p>
      <p><code>{cle}</code></p>
      <button type="button" className="secondaire" onClick={copier}>Copier la clé</button>
      {copie && <p role="status">{copie}</p>}
    </details>
  </section>
}
