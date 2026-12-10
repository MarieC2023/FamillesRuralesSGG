import { createElement, useState } from 'react'

const titres = { neon: 'Neon', blob: 'Blob' }

export async function interrogerService(service, requete) {
  try {
    const reponse = await requete(service)
    if (reponse?.statut !== 'OK') throw new Error('Résultat indisponible')
    if (service === 'blob' &&
        (typeof reponse.document?.titre !== 'string' || typeof reponse.document?.texte !== 'string')) {
      throw new Error('Document indisponible')
    }
    return { statut: 'ok', document: service === 'blob' ? reponse.document : undefined }
  } catch {
    return { statut: 'erreur' }
  }
}

export function ResultatSonde({ service, resultat }) {
  const contenu = resultat.statut === 'chargement' ? 'Contrôle en cours'
    : resultat.statut === 'erreur' ? 'Service indisponible'
    : resultat.statut === 'ok' ? 'Contrôle réussi'
    : 'Contrôle à lancer'
  return createElement('section', { 'aria-label': titres[service] },
    createElement('h2', null, titres[service]),
    createElement('p', { role: 'status' }, contenu),
    resultat.document && createElement('article', null,
      createElement('h3', null, resultat.document.titre),
      createElement('p', null, resultat.document.texte)))
}

export function InterfaceRecette({ requete }) {
  const [resultats, setResultats] = useState({
    neon: { statut: 'attente' }, blob: { statut: 'attente' }
  })

  async function lancer(service) {
    setResultats(precedents => ({ ...precedents, [service]: { statut: 'chargement' } }))
    const resultat = await interrogerService(service, requete)
    setResultats(precedents => ({ ...precedents, [service]: resultat }))
  }

  return createElement('main', null,
    createElement('h1', null, 'Essai React sur données synthétiques'),
    ...Object.keys(titres).map(service => createElement('div', { key: service },
      createElement('button', {
        type: 'button',
        disabled: resultats[service].statut === 'chargement',
        onClick: () => lancer(service)
      }, `Contrôler ${titres[service]}`),
      createElement(ResultatSonde, { service, resultat: resultats[service] }))))
}
