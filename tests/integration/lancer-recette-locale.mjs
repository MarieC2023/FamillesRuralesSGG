import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { once } from 'node:events'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { monterDocuments } from '../../server/documents/montage.js'
import { ORIGINE_RECETTE } from '../../server/auth/configuration.js'
import { histoire } from '../auth/fixture-integration.mjs'
import { id, portMemoire } from '../documents/fixtures.mjs'
import { pdfVierge, preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'

const instant = '2026-12-10T13:00:00Z'

export async function lancerRecetteLocale({ role = 'ADMIN', port = 0, recetteManuelle = false, modeCatalogue = 'v1', cataloguePublic = false, catalogueRecupere, horloge = () => instant, validateurFichier, titresMetier = false, pdfHistoriques = false, exigerVisuel = false, deposerPdfLocal, compositionLocale, fixtureAuth, ouvrirCatalogue, lireJournal,
  racineStatique = process.env.FR_CANDIDAT_DIST ?? 'dist', preparerCatalogue,
  monter = monterDocuments, suspendreAuth = false, secoursPublic = false, optimiserPortrait, preparerStockage, lectureSeuleEquipe = false, portsMaintenance } = {}) {
  assert(recetteManuelle ? port === 4188 : port !== 4188, 'Le port 4188 est réservé à la recette manuelle')
  assert(['ADMIN', 'MANAGER', 'SUPER_ADMIN'].includes(role))
  assert(['v1', 'v3', 'lecture-seule'].includes(modeCatalogue))
  const fixture = secoursPublic ? null : fixtureAuth ?? await histoire(role, { comptesExemple:true, enrollement:role==='SUPER_ADMIN' })
  const { catalogue, octets } = preparerMigrationSynthetique()
  if (titresMetier && !catalogueRecupere) {
    const titres = {
      'bulletin-cantine': 'Bulletin d’inscription cantine',
      'coupon-inscription': "👉 Coupon d'inscription pour les Vacances de la Toussaint 📝",
      'dossier-inscription': 'Dossier d’inscription', 'droit-image': "Droit à l'image",
      'fiche-sanitaire': 'Fiche sanitaire', 'formulaire-adhesion': "Formulaire d'adhésion à l'association Familles Rurales",
      'regles-vie': 'Règles de vie', 'reglement-restauration': 'Règlement intérieur',
      'reglement-centre': "Règlement intérieur de l'accueil de loisirs"
    }
    const titresCourants = {
      'restauration.menus': 'Menu', 'restauration.allergenes': 'Allergènes', 'restauration.fermetures': 'Fermeture de la restauration',
      'restauration.vacances': 'Vacances de la restauration', 'loisirs.ouvertures': 'Ouverture pendant les vacances scolaires',
      'loisirs.vacances': 'Programme des vacances', 'loisirs.camps': 'Camp d’été'
    }
    for (const document of Object.values(catalogue.documents)) {
      const titre = titres[document.slot] ?? titresCourants[document.category]
      if (titre) for (const version of [document.current, document.next, document.draft]) {
        if (version) version.title = titre
      }
    }
  }
  if (pdfHistoriques) {
    assert(!catalogueRecupere, 'Un instantané V3 doit être repris avec ses propres objets')
    for (const [idDocument, document] of Object.entries(catalogue.documents)) {
      if (!document.slot) {
        for (const [idFichier, fichier] of Object.entries(catalogue.files)) {
          if (fichier.documentId !== idDocument) continue
          octets.delete(fichier.pathname)
          delete catalogue.files[idFichier]
        }
        delete catalogue.documents[idDocument]
        continue
      }
      const fichier = catalogue.files[document.current.fileId]
      const octetsHistoriques = await readFile(new URL('../../public/docs/' + EMPLACEMENTS[document.slot], import.meta.url))
      assert(octetsHistoriques.subarray(0, 5).equals(Buffer.from('%PDF-')))
      const sha256 = createHash('sha256').update(octetsHistoriques).digest('hex')
      Object.assign(fichier, { sha256, sizeBytes: octetsHistoriques.byteLength, etag: '"' + sha256 + '"' })
      octets.set(fichier.pathname, octetsHistoriques)
    }
  }
  await preparerCatalogue?.(catalogue, octets)
  const memoire = portMemoire(catalogueRecupere ?? catalogue)
  const stockagePersistant = ouvrirCatalogue && await ouvrirCatalogue(catalogueRecupere ?? catalogue,octets)
  await preparerStockage?.(stockagePersistant)
  const reference = pdfVierge(2)
  const datesDepots = new Map()
  let origine
  let documents
  const hote = creerHoteDocumentaire({ racine: racineStatique, cataloguePublic, secoursPublic, compositionLocale:Boolean(compositionLocale),
    routes: request => documents(request),
    auth(request) {
      if (suspendreAuth && request.method !== 'GET' && request.method !== 'HEAD') {
        return Response.json({ erreur: 'ECRITURES_SUSPENDUES' }, { status: 503 })
      }
      const url = new URL(request.url)
      const origineRequete = request.headers.get('origin')
      if (url.origin !== origine || (origineRequete || request.method !== 'GET') && origineRequete !== origine ||
        request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 })
      // Adaptateur de la fixture HTTP locale. Le routeur déployable conserve son origine stricte.
      const headers = new Headers(request.headers)
      headers.set('origin', ORIGINE_RECETTE)
      headers.set('x-vercel-forwarded-for', '192.0.2.45')
      const options = { method: request.method, headers }
      if (request.body) Object.assign(options, { body: request.body, duplex: 'half' })
      return fixture.handler(new Request(new URL(url.pathname + url.search, ORIGINE_RECETTE), options))
    }
  })
  hote.listen(port, '127.0.0.1')
  await once(hote, 'listening')
  if (!recetteManuelle && hote.address().port === 4188) {
    await new Promise(resolve => hote.close(resolve))
    throw new Error('Port de recette manuelle attribué au banc automatique')
  }
  origine = 'http://127.0.0.1:' + hote.address().port
  documents = monter({
    exigerVisuel, deposerPdfLocal, compositionLocale, optimiserPortrait,
    lectureSeule: modeCatalogue === 'lecture-seule' || lectureSeuleEquipe,
    actualiserAlertesEnLecture: modeCatalogue === 'v3',
    ouvrirPoolMaintenance: () => fixture?.runtime.pool, identiteMaintenance: { environnement: 'local' }, portsMaintenance,
    origine, cleSession: new Uint8Array(32).fill(7), chargerAuth: () => fixture?.runtime, horloge,
    lireEvenementsComptes: lireJournal ?? (async () => (fixture?.journal ?? []).map((action, index) => ({
      action, id: id(910 + index), at: instant, acteur: null, cible: null
    }))),
    async validerFichier(contenu) {
      if (validateurFichier) return validateurFichier(contenu)
      if (!Buffer.from(contenu).equals(Buffer.from(reference))) {
        throw Object.assign(new Error('Seul le PDF de démonstration est accepté'), { code: 'TYPE_FICHIER_INVALIDE' })
      }
      return { octets: contenu, mediaType: 'application/pdf' }
    },
    ouvrirStockage: () => stockagePersistant ?? ({
      ...memoire, modeCatalogue,
      async lireFichier(chemin) { return octets.has(chemin) ? new Response(octets.get(chemin)).body : null },
      async deposerFichier(chemin, contenu) {
        if (octets.has(chemin)) throw Object.assign(new Error('Chemin synthétique déjà utilisé'), { code:'OBJET_EXISTANT' })
        datesDepots.set(chemin, horloge())
        octets.set(chemin, contenu)
      },
      async verifierDepot(chemin, attendu) {
        const contenu = octets.get(chemin)
        if (!contenu || createHash('sha256').update(contenu).digest('hex') !== attendu.sha256) return null
        return { ...attendu, createdAt: datesDepots.get(chemin) ?? horloge(), etag: '"fixture-nouveau"' }
      }
    })
  })
  return { hote, origine, fixture, releverCatalogue: stockagePersistant?.lireEtat ?? memoire.lireEtat }
}
