import { useId, useRef } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'

const dateVersion = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })

function AutresActions({ actions, desactive, agir }) {
  const menu = useRef(null)
  const declencheur = useRef(null)
  const detailId = useId()
  function fermer() {
    menu.current.open = false
    declencheur.current.focus()
  }
  return <details ref={menu} className="gestion-actions-document-menu"
    onKeyDown={event => {
      if (!menu.current.open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        fermer()
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const boutons = [...menu.current.querySelectorAll('button:not(:disabled)')]
        if (!boutons.length) return
        event.preventDefault()
        const index = boutons.indexOf(document.activeElement)
        const suivant = index === -1 ? (event.key === 'ArrowDown' ? 0 : boutons.length - 1) :
          (index + (event.key === 'ArrowDown' ? 1 : -1) + boutons.length) % boutons.length
        boutons[suivant].focus()
      }
    }}
    onBlur={() => {
      requestAnimationFrame(() => {
        if (menu.current && !menu.current.contains(document.activeElement)) menu.current.open = false
      })
    }}>
    <summary ref={declencheur} onClick={event => { if (desactive) event.preventDefault() }}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (desactive || event.repeat) return
        if (menu.current.open) fermer()
        else {
          menu.current.open = true
          requestAnimationFrame(() => menu.current?.querySelector('button:not(:disabled)')?.focus())
        }
      }}
      aria-disabled={desactive || undefined}>Autres actions</summary>
    <div className="gestion-actions-document-commandes">
      {[false, true].map(destructif => {
        const groupe = actions.filter(action => Boolean(action.destructif) === destructif)
        return groupe.length > 0 && <ul key={String(destructif)} className={destructif ? 'gestion-actions-document-destructives' : undefined}>
          {groupe.map(({ id, type, libelle, detail, desactive: indisponible }) =>
            <li key={id}><button type={type ?? 'button'} value={id} disabled={desactive || indisponible}
              aria-describedby={detail ? detailId : undefined} onClick={() => {
              fermer()
              if (type !== 'submit') agir(id)
            }}>{libelle}</button>{detail && <small id={detailId} className="d-block">{detail.title}
              {detail.date && <> · <time dateTime={detail.date}>{dateVersion.format(new Date(detail.date))}</time></>}</small>}
            </li>)}
        </ul>
      })}
    </div>
  </details>
}

export default function ActionsDocument({ actions, verrouille, agir }) {
  const { enregistrerNouveau, peutPrevisualiser, principale } = actions
  return <div className="gestion-actions-document">
    {actions.actions.length > 0 && <AutresActions actions={actions.actions} desactive={verrouille} agir={agir} />}
    <div className="gestion-actions-document-principales">
      {enregistrerNouveau && <button type="submit" value="brouillon" disabled={verrouille}>Enregistrer en brouillon</button>}
      <button type="submit" value="apercu" disabled={!peutPrevisualiser}>Prévisualiser</button>
      {principale && <ActionPrincipale type="submit" value={principale.id} disabled={principale.desactive}>
        {principale.libelle}
      </ActionPrincipale>}
    </div>
  </div>
}
