export function imagesPublication(publication) {
  return publication.dossier?.pages?.length ? publication.dossier.pages.map(page => page.href) :
    publication.mediaType?.startsWith('image/') ? [publication.href ?? '/api/documents/' + publication.id] : []
}
