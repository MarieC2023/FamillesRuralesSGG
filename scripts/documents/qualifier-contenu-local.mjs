import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { Socket } from 'node:net'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { convertirPages } from '../../shared/conversion-documentaire.js'
import { finaliserDossierDirect, reserverDepotDirect } from '../../server/documents/depot-direct.js'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { marquerObjetInutilise, supprimerObjetMarque } from '../../server/documents/nettoyage.js'
import { executerIntention, lireFluxPrevisualisation } from '../../server/documents/operations.js'
import { cheminFichier, TYPE_DOCX } from '../../server/documents/referentiel.js'
import { correspondanceRenduVerifie, creerValidateurDocumentaire } from '../../server/documents/validation-contenu.js'
import { acteur, documentaire, id, maintenant, portMemoire } from '../../tests/documents/fixtures.mjs'
import { creerPortsValidationLocale } from './ports-validation-locale.mjs'

const [cheminSharp, qpdf, python, copieProgramme] = process.argv.slice(2)
assert(cheminSharp && qpdf && python, 'Indiquer les chemins des trois outils locaux déjà qualifiés')
Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }
const { default: sharp } = await import(pathToFileURL(cheminSharp))
sharp.cache(false)

const PDF = 'application/pdf'
const JPEG = 'image/jpeg'
const PNG = 'image/png'
const WEBP = 'image/webp'
const limites = { pixels: 24_000_000, dimension: 6000, pagesPdf: 4, octetsPdfDecompresses: 22_000_000,
  octetsParType: { [PDF]: 16_000_000, [JPEG]: 4_000_000, [PNG]: 4_000_000, [WEBP]: 4_000_000, [TYPE_DOCX]: 4_000_000 } }
const relevés = {}
const valider = creerValidateurDocumentaire(creerPortsValidationLocale({ sharp, qpdf, python, relevés }), limites)
const resultats = []
const empreinte = octets => createHash('sha256').update(octets).digest('hex')

function pdf({ nombre = 1, rembourrage = 0, dictionnaire = '', compression = false } = {}) {
  const brut = Buffer.concat([Buffer.from('0.2 0.4 0.6 rg 0 0 64 64 re f\n'), Buffer.alloc(rembourrage, 32)])
  const contenu = compression ? deflateSync(brut) : brut
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R ' + dictionnaire + ' >>',
    '<< /Type /Pages /Count ' + nombre + ' /Kids [' + Array.from({ length: nombre }, (_, i) => (4 + i) + ' 0 R').join(' ') + '] >>',
    Buffer.concat([Buffer.from('<< /Length ' + contenu.length + (compression ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n'), contenu, Buffer.from('\nendstream')]),
    ...Array.from({ length: nombre }, () => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 64 64] /Resources << >> /Contents 3 0 R >>')
  ]
  let taille = 9
  const blocs = [Buffer.from('%PDF-1.4\n')]
  const positions = objets.map((objet, i) => {
    const position = taille
    const bloc = Buffer.concat([Buffer.from((i + 1) + ' 0 obj\n'), Buffer.from(objet), Buffer.from('\nendobj\n')])
    blocs.push(bloc)
    taille += bloc.length
    return position
  })
  blocs.push(Buffer.from('xref\n0 ' + (objets.length + 1) + '\n0000000000 65535 f \n' +
    positions.map(position => String(position).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size ' + (objets.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + taille + '\n%%EOF\n'))
  return Buffer.concat(blocs)
}

const initial = pdf({ nombre: 4, rembourrage: 15_199_000 })
const programme = pdf({ nombre: 4, rembourrage: 15_199_000 + (15_200_000 - initial.length) })
assert.equal(programme.length, 15_200_000)
if (copieProgramme) writeFileSync(copieProgramme, programme, { flag: 'wx' })

async function mesurer(nom, octets, mediaType, refus, preuvePort) {
  const debut = performance.now()
  let resultat
  if (refus) {
    await assert.rejects(valider(octets, { mediaType }), { code: refus }, nom)
    if (preuvePort) assert.equal(relevés.docx, preuvePort, nom)
  } else {
    resultat = await valider(octets, { mediaType })
    assert.equal(resultat.mediaType, mediaType)
  }
  resultats.push({ nom, octets: octets.length, resultat: refus ?? 'OK', ms: Math.round(performance.now() - debut) })
  return resultat
}

await mesurer('PDF simple', pdf(), PDF)
assert.equal((await mesurer('PDF synthétique 15,2 Mo', programme, PDF)).nombrePages, 4)
await mesurer('PDF tronqué', pdf().subarray(0, 130), PDF, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('PDF avec action', pdf({ dictionnaire: '/OpenAction << /S /Named /N /NextPage >>' }), PDF, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('PDF avec référence externe', pdf({ dictionnaire: '/Fixture << /S /URI /URI (https://example.invalid/) >>' }),
  PDF, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('PDF au-delà du nombre de pages', pdf({ nombre: 5 }), PDF, 'NOMBRE_PAGES_INVALIDE')
await mesurer('PDF au-delà de la taille', Buffer.alloc(16_000_001), PDF, 'TAILLE_FICHIER_INVALIDE')
await mesurer('PDF compressé valide', pdf({ rembourrage: 600, compression: true }), PDF)
await mesurer('PDF au-delà du budget décodé', pdf({ rembourrage: 22_100_000, compression: true }), PDF, 'STRUCTURE_FICHIER_INVALIDE')

const logo = { create: { width: 64, height: 64, channels: 3, background: '#446688' } }
const jpeg = await sharp(logo).jpeg().toBuffer()
const png = await sharp(logo).png().toBuffer()
const webp = await sharp(logo).webp({ lossless: true }).toBuffer()
await mesurer('JPG', jpeg, JPEG)
await mesurer('JPEG', jpeg, JPEG)
await mesurer('PNG', png, PNG)
await mesurer('WebP', webp, WEBP)
await mesurer('JPEG tronqué', jpeg.subarray(0, jpeg.length - 16), JPEG, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('PNG tronqué', png.subarray(0, 30), PNG, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('WebP RIFF tronqué', webp.subarray(0, -4), WEBP, 'STRUCTURE_FICHIER_INVALIDE')
await mesurer('type déclaré discordant', png, JPEG, 'TYPE_FICHIER_INVALIDE')
const dimensions = Buffer.from(png)
dimensions.writeUInt32BE(5000, 16)
dimensions.writeUInt32BE(5000, 20)
dimensions.writeUInt32BE(crc32(dimensions.subarray(12, 29)), 29)
await mesurer('PNG au-delà du plafond de pixels', dimensions, PNG, 'STRUCTURE_FICHIER_INVALIDE')
const exif = await sharp(logo).jpeg().withExif({ IFD0: { Artist: 'SYNTHETIQUE' } }).toBuffer()
await mesurer('JPEG avec métadonnées exclues du profil local', exif, JPEG, 'STRUCTURE_FICHIER_INVALIDE')

const fabriquerDocx = String.raw`
import base64, io, json, struct, sys, zipfile, zlib
ct = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
rel = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
doc = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Formulaire synthétique</w:t></w:r></w:p></w:body></w:document>'
def chunk(nature, valeur):
    return struct.pack('>I', len(valeur)) + nature + valeur + struct.pack('>I', zlib.crc32(nature + valeur))

def image(largeur=1, donnees=b'\0\xff\0\0\xff', extra=b''):
    entete = struct.pack('>IIBBBBB', largeur, 1, 8, 6, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', entete) + extra + chunk(b'IDAT', zlib.compress(donnees)) + chunk(b'IEND', b'')

def logo(png):
    rel_image = rel.replace('officeDocument" Target="word/document.xml', 'image" Target="media/logo.png')
    return {'[Content_Types].xml': ct.replace('><Override', '><Default Extension="png" ContentType="image/png"/><Override'),
            'word/_rels/document.xml.rels': rel_image, 'word/media/logo.png': png}

def archive(modifications):
    donnees = io.BytesIO()
    with zipfile.ZipFile(donnees, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for chemin, texte in (dict([('[Content_Types].xml', ct), ('_rels/.rels', rel), ('word/document.xml', doc)]) | modifications).items():
            z.writestr(chemin, texte.encode('utf-8') if isinstance(texte, str) else texte)
    return base64.b64encode(donnees.getvalue()).decode('ascii')
print(json.dumps({
    'bon': archive({}),
    'logo': archive(logo(image())),
    'logoJpeg': archive({
        'word/media/logo.jpg': base64.b64decode(sys.argv[1]),
        '[Content_Types].xml': ct.replace('><Override', '><Default Extension="jpg" ContentType="image/jpeg"/><Override'),
        'word/_rels/document.xml.rels': rel.replace('officeDocument" Target="word/document.xml', 'image" Target="media/logo.jpg')
    }),
    'logoCrc': archive(logo(image()[:-1] + b'X')),
    'logoDonnees': archive(logo(image(donnees=b'\0' * 50))),
    'logoPixels': archive(logo(image(largeur=1000001))),
    'logoMetadonnees': archive(logo(image(extra=chunk(b'iTXt', b'fixture')))),
    'logoNonLie': archive({k: v for k, v in logo(image()).items() if not k.endswith('xml.rels')}),
    'logoMime': archive({k: v.replace('image/png', 'image/svg+xml') if k == '[Content_Types].xml' else v
                         for k, v in logo(image()).items()}),
    'externe': archive({'_rels/.rels': rel.replace('Target=', 'TargetMode="External" Target=')}),
    'macro': archive({'word/vbaProject.bin': 'fixture'}),
    'xml': archive({'word/document.xml': '<invalide'}),
    'dtd': archive({'word/document.xml': '<!DOCTYPE w:document>' + doc}),
    'ratio': archive({'word/document.xml': doc + ' ' * 200000}),
    'chemin': archive({'../fixture.xml': '<fixture/>'})
}))
`
const jpegDocx = await sharp(logo).jpeg().toBuffer()
const generation = spawnSync(python, ['-I', '-c', fabriquerDocx, jpegDocx.toString('base64')], { timeout: 5000, maxBuffer: 64_000, windowsHide: true })
assert.equal(generation.status, 0)
const docx = Object.fromEntries(Object.entries(JSON.parse(generation.stdout.toString('utf8')))
  .map(([nom, b64]) => [nom, Buffer.from(b64, 'base64')]))
await mesurer('DOCX texte synthétique', docx.bon, TYPE_DOCX)
await mesurer('DOCX avec logo PNG interne', docx.logo, TYPE_DOCX)
await mesurer('DOCX tronqué', docx.bon.subarray(0, -12), TYPE_DOCX, 'STRUCTURE_FICHIER_INVALIDE', 'DOCX_CONTENEUR_INVALIDE')
for (const [nom, code] of [
  ['externe', 'DOCX_RELATION_INTERDITE'], ['macro', 'DOCX_PROFIL_REFUSE'], ['xml', 'DOCX_CONTENEUR_INVALIDE'],
  ['logoJpeg', 'DOCX_PROFIL_REFUSE'], ['logoCrc', 'DOCX_IMAGE_INVALIDE'], ['logoDonnees', 'DOCX_IMAGE_INVALIDE'], ['logoPixels', 'DOCX_BUDGET'],
  ['logoMetadonnees', 'DOCX_IMAGE_INVALIDE'], ['logoNonLie', 'DOCX_RELATION_INVALIDE'], ['logoMime', 'DOCX_TYPE_INVALIDE'],
  ['dtd', 'DOCX_XML_INTERDIT'], ['ratio', 'DOCX_BUDGET'], ['chemin', 'DOCX_CONTENEUR_INVALIDE']
]) await mesurer('DOCX ' + nom, docx[nom], TYPE_DOCX, 'STRUCTURE_FICHIER_INVALIDE', code)

const documentId = id(1), fichier = id(821), apercu = id(822), autre = id(823)
const categorie = 'restauration.menus'
const sortie = await convertirPages([{ fichier, numero: 1 }], 'allergenes', {
  signal: new AbortController().signal, limites: { pixelsPage: 24_000_000, pixelsDossier: 24_000_000, octetsDerives: 4_000_000 },
  ouvrir: async id => {
    assert.equal(id, fichier)
    return {
      dimensions: async () => ({ largeur: 64, hauteur: 64 }),
      rendre: async () => new Blob([await sharp(png).webp({ lossless: true }).toBuffer()], { type: WEBP }),
      fermer: async () => {}
    }
  }
})
const imageConvertie = Buffer.from(await sortie[0].blob.arrayBuffer())
const imageEtrangere = await sharp({ create: { ...logo.create, background: '#885555' } }).webp({ lossless: true }).toBuffer()
const etat = documentaire()
etat.documents[documentId].draft = { title: 'Menu synthétique', altText: 'Démonstration', fileId: null }
let courant = maintenant, actif = true, puts = 0, lectures = 0
const depot = new Map()
const stockage = { ...portMemoire(etat), modeCatalogue: 'v2',
  async lireDepotDirect(pathname) { return depot.get(pathname) },
  async lireFichier(pathname, meta) {
    lectures++
    const objet = depot.get(pathname)
    return objet?.etag === meta.etag ? new Response(objet.octets).body : null
  },
  async supprimerFichier(pathname, { ifMatch }) {
    assert.equal(depot.get(pathname)?.etag, ifMatch)
    depot.delete(pathname)
    return { etat: 'supprime' }
  }
}
const contexte = {
  acteur, scopeKey: 'a'.repeat(64), horloge: () => courant, autoriser: async () => actif,
  plafonds: { ...limites, fichiers: 3, fichiersDirects: 4, octetsDossier: 10_000_000 },
  usages: { affichage: true }, validerContenu: valider, verifierCorrespondance: correspondanceRenduVerifie
}
for (const [fileId, octets, mediaType] of [[fichier, png, PNG], [apercu, imageConvertie, WEBP], [autre, imageEtrangere, WEBP]]) {
  const { pathname, autorisation } = await reserverDepotDirect(stockage, {
    ...contexte, documentId, fileId, version: 1, operationId: fileId, expiresAt: '2026-12-09T12:08:00Z',
    direct: { mediaType, sizeBytes: octets.length, sha256: empreinte(octets) }
  }, async conditions => conditions)
  assert.equal(autorisation.pathname, pathname)
  assert(!depot.has(pathname))
  puts++
  depot.set(pathname, { pathname, octets, mediaType, etag: '"fixture-' + puts + '"', createdAt: courant })
}
const diffuser = fileId => preparerDiffusionPublique(stockage, { documentId, fichierId: fileId, maintenant: courant })
assert.equal((await diffuser(apercu)).statut, 404)
const finaliser = idApercu => finaliserDossierDirect(stockage, { categorie, documentId, version: 1,
  sources: [{ id: fichier, nom: 'menu.png' }], pages: [{ fichier, numero: 1, apercu: idApercu }], annexes: []
}, { ...contexte, operationId: id(824) })
await assert.rejects(finaliser(autre), { code: 'APERCU_NON_VERIFIE' })
stockage.injecter('apres')
const rattache = await finaliser(apercu)
assert.deepEqual(await finaliser(apercu), rattache)
assert.equal(puts, 3)
assert.equal(stockage.lireEtat().documentEvents.length, 1)
const prive = { ...contexte, documentId, version: 2, vue: 'draft', fichierId: fichier }
await (await lireFluxPrevisualisation(stockage, prive)).stream.cancel()
actif = false
await assert.rejects(lireFluxPrevisualisation(stockage, prive), { code: 'DOCUMENT_INDISPONIBLE' })
actif = true
const agir = (action, version, autres = {}) => executerIntention(stockage, { ...contexte, maintenant: courant,
  operationId: id(830 + version), commande: { action, version, documentId, ...autres }
})
const fin = '2026-12-10T12:00:00Z'
await agir('publier', 2, { endAt: fin })
const publicInitial = await diffuser(apercu)
assert.equal(publicInitial.statut, 200)
await publicInitial.stream.cancel()
assert.equal((await diffuser(fichier)).statut, 404)
await agir('mettre_corbeille', 3)
assert.equal((await diffuser(apercu)).statut, 404)
await agir('restaurer', 4)
await (await diffuser(apercu)).stream.cancel()
courant = fin
const lecturesAvant = lectures
assert.equal((await diffuser(apercu)).statut, 404)
assert.equal(lectures, lecturesAvant)
const rejet = depot.get(cheminFichier(documentId, autre))
const marqueur = await marquerObjetInutilise(stockage, rejet, courant)
assert.equal((await supprimerObjetMarque(stockage, marqueur, courant)).etat, 'supprime')
assert(depot.has(cheminFichier(documentId, fichier)))

console.log(JSON.stringify({ resultats, parcoursReelLocal: 'OK', octetsPdfDecompresses: relevés.pdfDecompresses,
  picNodeKio: process.resourceUsage().maxRSS }, null, 2))
