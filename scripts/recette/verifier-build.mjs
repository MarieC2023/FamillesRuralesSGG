import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import equipeHistorique from '../../src/data/team.json' with { type: 'json' }
import { pathToFileURL } from 'node:url'

const dist = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) : new URL('../../dist/', import.meta.url)

const mode = process.argv[3]
assert(mode === undefined || mode === '--preview')
const preview = mode === '--preview'
const docs = [
  'BulletinInscriptionCantine.pdf', 'CouponInscription.pdf', 'DossierInscription.pdf',
  'DroitALimage.pdf', 'FicheSanitaire.pdf', 'FormulaireAdhesionFamillesRurales.pdf',
  'RegleDeVie.pdf', 'ReglementInterieur.pdf', 'ReglementInterieurCentre.pdf'
]
for (const fichier of preview ? [] : docs) {
  const contenu = readFileSync(new URL(`docs/${fichier}`, dist))
  const original = readFileSync(new URL(`../../public/docs/${fichier}`, import.meta.url))
  assert(contenu.subarray(0, 5).toString() === '%PDF-', fichier)
  assert(contenu.equals(original), fichier)
}

const fichiers = readdirSync(dist, { recursive: true })
assert(!fichiers.some(chemin => /\.map(?:\.gz|\.br)?$/i.test(chemin)), 'Source map presente dans la sortie publique')
const html = readFileSync(new URL('index.html', dist), 'utf8')
assert.equal(html.includes('<meta name="catalogue-public" content="actif">'), preview)
if (preview) assert(!fichiers.some(chemin => /(?:^|\/)docs(?:\/|$)|\.pdf$/i.test(chemin.replaceAll('\\', '/'))))
if (preview) {
  const noms = new Set(equipeHistorique.map(fiche => 'assets/' + fiche.image))
  assert(!fichiers.some(chemin => noms.has(chemin.replaceAll('\\', '/'))), 'Portrait historique exposé')
}
const prive = /DATABASE_URL|BLOB_RECETTE_READ_WRITE_TOKEN|FR_DOCUMENT_SESSION_KEY|fr_recette_service|AUTH_RATE_LIMIT_SECRET|BETTER_AUTH_SECRET|INSERT\s+INTO\s+app_auth|APP_ENV|SCRAM-SHA-256-PLUS|api\/recette-(?:neon|blob)|direction-demo|Demo-Familles-2026|test_compte|Essai React sur données synthétiques/
assert(!fichiers.some(p => /(?:^|[/\\])(?:api|scripts|server|recette)(?:[/\\]|$)/.test(p)))
for (const fichier of fichiers.filter(p => /\.(?:html|js|css)$/.test(p))) {
  const contenu = readFileSync(new URL(fichier.replaceAll('\\', '/'), dist), 'utf8')
  assert.doesNotMatch(contenu, prive, fichier)
  assert.doesNotMatch(contenu, /sourceMappingURL\s*=/, fichier)
  if (preview) assert(!equipeHistorique.some(fiche => contenu.includes(fiche.image) ||
    (fiche.presentation && contenu.includes(fiche.presentation))), 'Données historiques de l’équipe dans ' + fichier)
}

const configuration = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))
if (configuration.routes) {
  const { git, ...overlay } = configuration
  const attendu = JSON.parse(readFileSync(new URL('../../config/vercel.preview.json', import.meta.url), 'utf8'))
  assert.deepEqual(overlay, attendu)
  assert.deepEqual(git, { deploymentEnabled: { 'feature/qualification-distante-20261222': false, 'feature/sonde-capacite-pdf-locale': false, 'feature/qualification-blob-secours-isoles': false, 'feature/qualification-secours-isolee': false, 'feature/livraison-consolidee-20261228': false, 'feature/finalisation-integree-20261229': false } })
  const [documents, entreeInterne, pdf, traitement, api, , fallback] = configuration.routes
  const repli = new RegExp('^' + fallback.src + '$')
  assert(new RegExp('^' + documents.src + '$').test('/docs/DossierInscription.pdf'))
  assert.equal(documents.dest, '/api/index?__peri_path=/api/__document-historique/$1')
  assert.equal(pdf.dest, '/api/pdf-runtime?__peri_path=$1')
  assert.equal(traitement.dest, pdf.dest)
  assert.equal(entreeInterne.status, 404)
  assert.equal(api.dest, '/api/index?__peri_path=$1')
  for (const p of ['/', '/contact', '/restaurant-scolaire', '/route-inconnue']) assert(repli.test(p), p)
  for (const p of ['/api', '/api/', '/api/auth/get-session', '/docs/DossierInscription.pdf', '/assets/image.webp']) {
    assert(!repli.test(p), p)
  }
} else {
  const { rewrites: [rewrite], functions } = configuration
  assert.equal(rewrite.destination, '/')
  assert.match(rewrite.source, /^\/:path\(.+\)$/)
  const spa = new RegExp(`^/${rewrite.source.slice(7, -1)}$`)
  for (const p of ['/', '/contact', '/restaurant-scolaire', '/route-inconnue', '/docs/DossierInscription.pdf']) {
    assert(spa.test(p), p)
  }
  for (const p of ['/api', '/api/', '/api/recette-neon', '/api/recette-blob', '/api/recette-blob/', '/api/auth/get-session']) {
    assert(!spa.test(p), p)
  }
  assert.equal(functions, undefined)
}
for (const chemin of ['api/recette-neon.js', 'api/recette-blob.js', 'server/recette/sonde.js']) {
  assert(!existsSync(new URL('../../' + chemin, import.meta.url)), chemin)
}
console.log(preview ? 'Build statique Preview : marqueur présent, aucun PDF historique ni fuite repérée.' :
  'Build public : 9 PDF identiques, sondes retirées et routes API exclues du repli SPA.')
