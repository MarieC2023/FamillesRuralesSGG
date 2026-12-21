import benevoles from '@/assets/benevoles.webp'
import benevoles2 from '@/assets/benevoles2.webp'

const historiques = { benevoles, benevoles2 }

export function urlImageBenevoles(reference, prive = false) {
  return Object.hasOwn(historiques, reference) ? historiques[reference] :
    '/api/' + (prive ? 'admin' : 'documents') + '/benevoles/image/' + encodeURIComponent(reference)
}

export function deplacer(elements, index, sens) {
  const cible = index + sens
  if (cible < 0 || cible >= elements.length) return elements
  const resultat = [...elements]
  resultat[index] = elements[cible]
  resultat[cible] = elements[index]
  return resultat
}
