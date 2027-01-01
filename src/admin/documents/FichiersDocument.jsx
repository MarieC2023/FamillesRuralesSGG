import { useRef } from 'react'
import { fichierAdministratifHistorique } from '../../../shared/emplacements-administratifs.js'

const formats = {
  'application/pdf': 'PDF', 'image/webp': 'WebP', 'image/jpeg': 'JPEG', 'image/png': 'PNG',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX'
}
const taille = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const enKo = octets => taille.format(octets / 1000) + ' Ko'

export function ImportFichier({ document, depot, historique, preparation, pret, choisir, retirer }) {
  const champ = useRef(null)
  const { publie, avecFichier, brouillonDistinct, nomOriginal, nomOriginalPublie } = document
  const fichierEnLigne = publie || historique
  const fichierAlias = fichierAdministratifHistorique(document.slot)
  const preparationDistincte = avecFichier && (document.programme ? document.brouillonDiffereDuProgramme :
    !publie || brouillonDistinct || nomOriginal !== nomOriginalPublie)
  const etat = preparation ? 'Préparation du fichier en cours.' : ({
    invalide: 'Fichier refusé.',
    echec: 'La préparation du fichier a échoué.',
    incertain: 'Préparation du fichier à vérifier.',
    selectionne: 'Fichier sélectionné, en attente de préparation.'
  })[depot?.statut]

  return <div className="mb-3 text-break">
    {(fichierEnLigne || document.programme) && <p className="mb-2"><strong>Fichier actuellement publié</strong><br />
      {fichierEnLigne ? nomOriginalPublie ?? (fichierAlias ? 'Lien historique : ' + fichierAlias : 'Nom original indisponible') : 'Aucun fichier en ligne'}</p>}
    {document.programme && <p className="mb-2"><strong>Prochain fichier</strong><br />
      {document.nomOriginalProgramme ?? 'Nom original indisponible'}</p>}
    {depot ? <p className="mb-2"><strong>{fichierEnLigne || avecFichier ? 'Nouveau fichier sélectionné' : 'Fichier sélectionné'}</strong><br />
      {depot.nom}<br /><span role="status">{etat}</span></p> :
      preparationDistincte && <p className="mb-2"><strong>Fichier préparé</strong><br />
        {nomOriginal ?? 'Nom original indisponible'}{pret && <><br /><span role="status">Prêt à être publié.</span></>}</p>}
    <input ref={champ} id="document-fichier" hidden aria-label="Fichier à ajouter ou à remplacer"
      type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={event => {
        const fichier = event.target.files[0]
        if (fichier) choisir(fichier)
      }} />
    <div className="d-flex flex-wrap gap-2">
      <button type="button" onClick={() => { champ.current.value = ''; champ.current.click() }}>
        {depot || avecFichier || fichierEnLigne ? 'Remplacer le fichier' : 'Choisir un fichier'}
      </button>
      {depot && <button type="button" onClick={retirer}>Retirer le fichier choisi</button>}
    </div>
  </div>
}

export function InformationsFichiers({ bilan, nom, pret }) {
  if (!bilan) return null
  const gain = bilan.comparaisonDirecte && bilan.octets > 0 ?
    Math.round(100 * (1 - bilan.octetsOptimises / bilan.octets)) : 0
  const noms = bilan.nomsOriginaux?.length ? bilan.nomsOriginaux.join(', ') : nom
  const annexes = bilan.annexes ?? []
  const plusieurs = bilan.nombreOriginaux > 1 || annexes.length > 0

  return <details className="mb-2"><summary>Informations sur le fichier</summary>
    <div className="pt-2 text-break">
      {pret && <p className="mb-2"><strong>Votre document est prêt à être publié</strong></p>}
      <dl className="mb-2">
        {noms && <><dt>{plusieurs ? 'Fichiers sélectionnés' : 'Fichier sélectionné'}</dt><dd>{noms}</dd></>}
        <dt>{plusieurs ? 'Taille des fichiers originaux du visuel' : 'Taille du fichier original'}</dt><dd>{enKo(bilan.octets)}</dd>
        {bilan.pages ? <>
          <dt>{gain > 0 ? 'Taille optimisée pour le site' : 'Taille du visuel pour le site'}</dt><dd>{enKo(bilan.octetsOptimises)}</dd>
          <dt>{gain > 0 ? 'Format optimisé' : 'Format d’affichage'}</dt>
          <dd>{formats[bilan.formatOptimise]} — {bilan.pages} {bilan.pages > 1 ? 'pages' : 'page'}</dd>
        </> : <><dt>Format du document</dt><dd>{bilan.formats.map(format => formats[format] ?? format).join(', ')}</dd></>}
        {annexes.length > 0 && <><dt>Annexes téléchargeables</dt><dd><ul className="mb-0">{annexes.map(({ nom, format, octets }, index) =>
          <li key={index}>{[nom, formats[format], enKo(octets)].filter(Boolean).join(' — ')}</li>)}</ul></dd></>}
      </dl>
      {gain > 0 ? <p><strong>{gain} % plus léger</strong><br />
        Votre document a été optimisé pour s’afficher plus rapidement sur le site.</p> :
        bilan.pages > 0 && <p>Le visuel a été préparé dans un format adapté à son affichage sur le site.</p>}
    </div>
  </details>
}
