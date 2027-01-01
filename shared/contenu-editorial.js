export const MAX_IMAGE_EDITORIALE = 1_500_000
export const NB_SECTIONS_MAX = 24
const typesBlocs = new Set(['p', 'h2', 'h3', 'ul', 'ol'])
const cle = valeur => typeof valeur === 'string' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(valeur)
const uuid = valeur => typeof valeur === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(valeur)
const texte = (valeur, max) => typeof valeur === 'string' && valeur.trim() && valeur.length <= max

function champs(objet, obligatoires, facultatifs = []) {
  return objet && typeof objet === 'object' && !Array.isArray(objet) &&
    obligatoires.every(cle => Object.hasOwn(objet, cle)) &&
    Object.keys(objet).every(cle => obligatoires.includes(cle) || facultatifs.includes(cle))
}

export function lienEditorialValide(lien) {
  if (!texte(lien, 400) || lien !== lien.trim() || (lien.includes('\\') || [...lien].some(caractere => caractere.charCodeAt(0) <= 32 || caractere.charCodeAt(0) === 127))) return false
  if (lien.startsWith('/') && !lien.startsWith('//')) return true
  try {
    const url = new URL(lien)
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password
  } catch {
    return false
  }
}

function fragmentsValides(fragments) {
  return Array.isArray(fragments) && fragments.length > 0 && fragments.length <= 60 &&
    fragments.every(fragment => champs(fragment, ['texte'], ['gras', 'italique', 'souligne', 'lien']) &&
      typeof fragment.texte === 'string' && fragment.texte.length > 0 && fragment.texte.length <= 2000 &&
      (fragment.gras === undefined || fragment.gras === true) &&
      (fragment.italique === undefined || fragment.italique === true) &&
      (fragment.souligne === undefined || fragment.souligne === true) &&
      (fragment.lien === undefined || lienEditorialValide(fragment.lien)))
}

export function blocEditorialValide(bloc) {
  if (!typesBlocs.has(bloc?.type)) return false
  if (bloc.type === 'ul' || bloc.type === 'ol') return champs(bloc, ['type', 'elements']) &&
    Array.isArray(bloc.elements) && bloc.elements.length > 0 && bloc.elements.length <= 24 &&
    bloc.elements.every(fragmentsValides)
  return champs(bloc, ['type', 'fragments']) && fragmentsValides(bloc.fragments)
}

export function sectionEditorialeValide(section) {
  return champs(section, ['id', 'visible', 'blocs', 'images', 'bouton'], ['imagesVisibles']) && cle(section.id) &&
    typeof section.visible === 'boolean' && (section.imagesVisibles === undefined || typeof section.imagesVisibles === 'boolean') &&
    Array.isArray(section.blocs) && section.blocs.length <= 36 && section.blocs.every(blocEditorialValide) &&
    Array.isArray(section.images) && section.images.length <= 6 &&
    section.images.every(image => champs(image, ['reference', 'alt'], ['visible']) && (image.visible === undefined || typeof image.visible === 'boolean') &&
      (['benevoles', 'benevoles2'].includes(image.reference) || uuid(image.reference)) && texte(image.alt, 220)) &&
    new Set(section.images.map(image => image.reference)).size === section.images.length &&
    (section.bouton === null || champs(section.bouton, ['libelle', 'lien']) &&
      texte(section.bouton.libelle, 100) && lienEditorialValide(section.bouton.lien))
}

export function pageEditorialeValide(page) {
  return champs(page, ['titre', 'sections'], ['ordreImages']) && texte(page.titre, 180) &&
    Array.isArray(page.sections) && page.sections.length <= NB_SECTIONS_MAX &&
    page.sections.every(sectionEditorialeValide) &&
    new Set(page.sections.map(section => section.id)).size === page.sections.length && ordreImagesValide(page) &&
    new TextEncoder().encode(JSON.stringify(page)).byteLength <= 120_000
}
export const imageEditorialeVisible = (section, image) => (section.imagesVisibles ?? section.visible) && image.visible !== false

export const cleImageEditoriale = (section, image) => section.id + ':' + image.reference

export function imagesEditoriales(page) {
  const images = new Map(page.sections.flatMap(section => section.images.map(image =>
    [cleImageEditoriale(section, image), { section, image, cle: cleImageEditoriale(section, image) }])))
  const ordre = (page.ordreImages ?? []).flatMap(cle => {
    const entree = images.get(cle)
    images.delete(cle)
    return entree ? [entree] : []
  })
  return [...ordre, ...images.values()]
}

function ordreImagesValide(page) {
  if (page.ordreImages === undefined) return true
  const attendues = new Set(page.sections.flatMap(section => section.images.map(image => cleImageEditoriale(section, image))))
  return Array.isArray(page.ordreImages) && new Set(page.ordreImages).size === page.ordreImages.length &&
    page.ordreImages.every(cle => attendues.has(cle))
}
