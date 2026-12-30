import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'

const invalide = { statut: 400, erreur: 'SAISIE_INVALIDE' }
const incomplet = { statut: 400, erreur: 'CORPS_INCOMPLET' }
const volumineux = { statut: 413, erreur: 'CORPS_TROP_VOLUMINEUX' }
const delaiDepasse = { statut: 408, erreur: 'CORPS_INCOMPLET' }

function lireFlux(req, longueur, maximum, delaiMs) {
  return new Promise(resolve => {
    const morceaux = []
    let octets = 0
    // Le lanceur Vercel peut relayer data et end via un autre émetteur.
    const sources = []
    function terminer(resultat) {
      clearTimeout(delai)
      for (const [source, evenement, listener] of sources) source.off(evenement, listener)
      if (!resultat.body) req.pause()
      resolve(resultat)
    }
    function recevoir(bloc) {
      if (!Buffer.isBuffer(bloc)) return terminer(incomplet)
      octets += bloc.length
      if (octets > maximum) terminer(volumineux)
      else morceaux.push(bloc)
    }
    const interrompu = () => terminer(incomplet)
    const fin = () => terminer(req.complete === true && !req.aborted && (longueur === null || longueur === octets)
      ? { body: Buffer.concat(morceaux, octets) } : incomplet)
    const delai = setTimeout(() => terminer(delaiDepasse), delaiMs)
    for (const [evenement, listener] of [
      ['aborted', interrompu], ['error', interrompu], ['close', interrompu], ['end', fin], ['data', recevoir],
    ]) sources.push([req.on(evenement, listener), evenement, listener])
    req.resume()
  })
}

function lireCorpsTamponne(req, longueur, maximum, binaire) {
  const contenu = req.body
  if (contenu === undefined) return null
  if (binaire && !Buffer.isBuffer(contenu)) return invalide
  if (Buffer.isBuffer(contenu) || typeof contenu === 'string') {
    const taille = Buffer.byteLength(contenu)
    if (taille > maximum) return volumineux
    // Un scalaire JSON déjà analysé ne peut pas valoir le texte brut de même taille.
    if (longueur !== null && longueur !== taille) return invalide
    if (typeof contenu === 'string' && longueur === null) return null
    return { body: Buffer.from(contenu) }
  }
  if (!contenu || typeof contenu !== 'object' || Array.isArray(contenu)) return invalide
  // Le JSON compact ne permet pas de retrouver la longueur du transfert.
  if (longueur === null) return null
  if (longueur === 0) return incomplet
  const body = Buffer.from(JSON.stringify(contenu))
  return body.length > maximum ? volumineux : { body }
}

export async function lireCorpsNode(req, maximum, { binaire = false } = {}) {
  const valeur = req.headers['content-length']
  const transfert = req.headers['transfer-encoding']
  if (valeur !== undefined && (typeof valeur !== 'string' || !/^\d+$/.test(valeur) || transfert !== undefined) ||
      transfert !== undefined && (typeof transfert !== 'string' || !/^chunked$/i.test(transfert))) return invalide
  const longueur = valeur === undefined ? null : Number(valeur)
  if (longueur > maximum) return volumineux
  if (req.aborted || (req.destroyed && req.complete !== true)) return incomplet

  try {
    const fournisseur = Object.hasOwn(req, 'body')
    const tamponne = fournisseur && req.complete === true && (!binaire || /^application\/octet-stream(?:\s*;|$)/i.test(req.headers['content-type'] ?? ''))
      ? lireCorpsTamponne(req, longueur, maximum, binaire) : null
    if (!tamponne && !fournisseur && (req.readableEnded || Readable.isDisturbed(req))) return incomplet
    const resultat = tamponne ?? await lireFlux(req, longueur, maximum, binaire ? 5000 : 1000)
    if (!resultat.body || binaire) return resultat
    const objet = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(resultat.body))
    return objet && typeof objet === 'object' && !Array.isArray(objet) ? resultat : invalide
  } catch {
    return invalide
  }
}
