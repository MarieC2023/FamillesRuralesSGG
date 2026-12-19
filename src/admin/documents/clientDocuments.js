const racine = '/api/admin/documents'

async function appeler(chemin = '', { method = 'GET', objet, corps, operation, headers = {}, base = racine, signal } = {}) {
  const reponse = await fetch(base + chemin, {
    method, signal, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    headers: { ...headers, ...(objet ? { 'content-type': 'application/json' } : {}),
      ...(operation ? { 'idempotency-key': operation.id } : {}) },
    body: objet ? JSON.stringify(objet) : corps
  })
  const resultat = await reponse.json().catch(() => null)
  if (!reponse.ok || resultat === null) {
    throw Object.assign(new Error('Demande documentaire indisponible'), {
      code: resultat?.erreur ?? 'REPONSE_INDISPONIBLE', statut: reponse.status
    })
  }
  return resultat
}

const creerOperation = document => ({
  id: crypto.randomUUID(), fileId: crypto.randomUUID(), documentId: document.id ?? crypto.randomUUID()
})
const relire = resultat => appeler('/' + resultat.documentId)

export const sourceRubriques = {
  lire: () => appeler('', { base: '/api/admin/rubriques' }),
  previsualiser: date => appeler('?date=' + encodeURIComponent(date), { base: '/api/admin/rubriques' }),
  ecrire: (objet, operation) => appeler('', { base: '/api/admin/rubriques', method: 'POST', objet, operation })
}

export const sourceDocuments = {
  creerOperation,
  lister: () => appeler(),
  emplacement: (emplacement, signal) => appeler('?emplacement=' + encodeURIComponent(emplacement), { base: '/api/documents', signal }),
  publications: (categorie, signal) => appeler('?categorie=' + encodeURIComponent(categorie), { base: '/api/documents', signal }),
  visuel: (categorie, signal) => appeler('?visuel=' + encodeURIComponent(categorie), { base: '/api/documents', signal }),
  stockage: () => appeler('/stockage'),
  maintenance: signal => appeler('/maintenance', { signal }),
  alertes: signal => appeler('', { base:'/api/admin/notifications', signal }),
  marquerLues: ids => appeler('', { base:'/api/admin/notifications', method:'POST', objet:{ ids } }),
  archives: signal => appeler('/maintenance/archives', { signal }),
  journal: () => appeler('', { base: '/api/admin/journal' }),
  enregistrer(document, operation) {
    const contenu = { title: document.title.trim() }
    return appeler(document.id ? '/' + document.id : '', {
      method: document.id ? 'PATCH' : 'POST',
      operation,
      objet: document.id ? { ...contenu, version: document.version } : {
        ...contenu, category: document.category, slot: document.slot || null, documentId: operation.documentId,
        ...(document.rubrique && { rubrique: document.rubrique })
      }
    }).then(relire)
  },
  async previsualiser(document, { vue = 'draft', archive } = {}) {
    const parametres = new URLSearchParams({ version: document.version, vue, ...(archive && { archive }) })
    const chemin = '/' + document.id + '/previsualisation?' + parametres
    const resultat = await appeler(chemin)
    return { ...resultat, href: resultat.mediaType ? racine + chemin + '&fichier=1' : null }
  },
  async reordonner(categorie, documentIds, categoryRevision, operation, espace) {
    const reponse = await fetch('/api/admin/categories/' + encodeURIComponent(categorie) + '/ordre', {
      method: 'PUT', cache: 'no-store', credentials: 'same-origin', redirect: 'error',
      headers: { 'content-type': 'application/json', 'idempotency-key': operation.id },
      body: JSON.stringify({ documentIds, categoryRevision, espace })
    })
    if (!reponse.ok) {
      const diagnostic = await reponse.json().catch(() => null)
      throw Object.assign(new Error('Ordre non confirmé'), { statut: reponse.status, code: diagnostic?.erreur })
    }
    return appeler()
  },
  publier(commande, operation) {
    return appeler('/actions', { method: 'POST', operation, objet: commande }).then(relire)
  },
  reserverDepotDirect(document, direct, operation) {
    return appeler('/' + document.id + '/depot-direct', {
      method: 'POST', operation, objet: { fileId: operation.fileId, version: document.version, direct }
    })
  },
  finaliserDepotDirect(document, { sources, pages, annexes, originauxPublics }, operation) {
    return appeler('/' + document.id + '/finaliser-depot-direct', {
      method: 'POST', operation,
      objet: { version: document.version, categorie: document.category, sources, pages, annexes, originauxPublics }
    }).then(relire)
  },
  reprendreComposition(document, signal) {
    return appeler('/' + document.id + '/composer-local?version=' + document.version, { signal })
      .catch(echec => {
        if (echec.statut === 405) return null
        throw echec
      })
  },
  ordonnerComposition(document, objet) {
    return appeler('/' + document.id + '/composer-local', { method:'PUT', objet,
      headers:{ 'x-document-version':document.version } })
  },
  recommencerComposition(document) {
    return appeler('/' + document.id + '/composer-local', { method:'DELETE',
      headers:{ 'x-document-version':document.version } })
  },
  preparerPiece(document, { id, fichier, usage, remplacer }) {
    return appeler('/'+document.id+'/composer-local',{ method:'POST', corps:fichier,
      headers:{ 'x-document-version':document.version,'x-document-file-id':id,'x-usage-fichier':usage,
        'x-nom-fichier':encodeURIComponent(fichier.name), ...(remplacer ? { 'x-remplacer-fichier':remplacer } : {}) } })
  },
  enregistrerComposition(document, commande, operation) {
    return appeler('/'+document.id+'/composer-local',{ method:'POST', objet:commande, operation,
      headers:{ 'x-document-version':document.version } }).then(relire)
  },
  deposer(document, fichier, operation, reprendre) {
    return appeler('/' + document.id + '/fichier', {
      method: 'POST', corps: fichier, operation,
      headers: { 'x-document-file-id': operation.fileId, 'x-document-version': document.version,
        'x-document-nom-original': encodeURIComponent(fichier.name),
        ...(reprendre ? { 'x-document-reprise': 'lecture' } : {}) }
    }).then(relire)
  }
}
