import { lienEditorialValide } from '../../shared/contenu-editorial.js'

function fragmentsDe(parent) {
  const fragments = []
  function ajouter(texte, style) {
    if (!texte) return
    const precedent = fragments.at(-1)
    if (precedent && precedent.gras === style.gras && precedent.italique === style.italique &&
      precedent.souligne === style.souligne && precedent.lien === style.lien && precedent.texte.length + texte.length <= 2000) precedent.texte += texte
    else fragments.push({ texte, ...style })
  }
  function visiter(noeud, style) {
    if (noeud.nodeType === Node.TEXT_NODE) return ajouter(noeud.textContent, style)
    if (noeud.nodeType !== Node.ELEMENT_NODE || ['SCRIPT','STYLE','IMG','IFRAME','OBJECT','SVG'].includes(noeud.tagName)) return
    if (noeud.tagName === 'BR') return ajouter('\n', style)
    const suivant = { ...style }
    if (['B', 'STRONG'].includes(noeud.tagName) || ['bold','700'].includes(noeud.style.fontWeight)) suivant.gras = true
    if (['I', 'EM'].includes(noeud.tagName) || noeud.style.fontStyle === 'italic') suivant.italique = true
    if (noeud.tagName === 'U' || /\bunderline\b/.test(noeud.style.textDecoration)) suivant.souligne = true
    const lien = noeud.tagName === 'A' && noeud.getAttribute('href')
    if (lienEditorialValide(lien)) suivant.lien = lien
    for (const enfant of noeud.childNodes) visiter(enfant, suivant)
  }
  for (const enfant of parent.childNodes) visiter(enfant, {})
  return fragments.some(fragment => fragment.texte.trim()) ? fragments : []
}

export function lireBlocsEditorial(racine) {
  if (!racine) return []
  const blocs = []
  const courant = document.createDocumentFragment()
  function vider() {
    const fragments = fragmentsDe(courant)
    if (fragments.length) blocs.push({ type: 'p', fragments })
    courant.replaceChildren()
  }
  const tags = ['p', 'div', 'h2', 'h3', 'ul', 'ol']
  function visiter(noeud) {
    const tag = noeud.tagName?.toLowerCase()
    if (!tags.includes(tag)) {
      courant.append(noeud.cloneNode(true))
      return
    }
    vider()
    if (tag === 'div' && [...noeud.children].some(enfant => tags.includes(enfant.localName))) {
      for (const enfant of noeud.childNodes) visiter(enfant)
      vider()
      return
    }
    if (tag === 'ul' || tag === 'ol') {
      const elements = [...noeud.children].filter(element => element.tagName === 'LI').map(fragmentsDe).filter(ligne => ligne.length)
      if (elements.length) blocs.push({ type: tag, elements })
    } else {
      const fragments = fragmentsDe(noeud)
      if (fragments.length) blocs.push({ type: tag === 'div' ? 'p' : tag, fragments })
    }
  }
  for (const noeud of racine.childNodes) visiter(noeud)
  vider()
  return blocs
}
