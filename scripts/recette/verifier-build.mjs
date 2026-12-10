import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const docs = [
  'BulletinInscriptionCantine.pdf', 'CouponInscription.pdf', 'DossierInscription.pdf',
  'DroitALimage.pdf', 'FicheSanitaire.pdf', 'FormulaireAdhesionFamillesRurales.pdf',
  'RegleDeVie.pdf', 'ReglementInterieur.pdf', 'ReglementInterieurCentre.pdf'
]
for (const fichier of docs) {
  const contenu = readFileSync(new URL(`../../dist/docs/${fichier}`, import.meta.url))
  const original = readFileSync(new URL(`../../public/docs/${fichier}`, import.meta.url))
  assert(contenu.subarray(0, 5).toString() === '%PDF-', fichier)
  assert(contenu.equals(original), fichier)
}

const dist = new URL('../../dist/', import.meta.url)
const fichiers = readdirSync(dist, { recursive: true })
const prive = /DATABASE_URL|BLOB_RECETTE_READ_WRITE_TOKEN|APP_ENV|SCRAM-SHA-256-PLUS|api\/recette-(?:neon|blob)|Essai React sur données synthétiques/
assert(!fichiers.some(p => /(?:^|[/\\])(?:api|scripts|server|recette)(?:[/\\]|$)/.test(p)))
for (const fichier of fichiers.filter(p => /\.(?:html|js|css)$/.test(p))) {
  assert.doesNotMatch(readFileSync(new URL(fichier.replaceAll('\\', '/'), dist), 'utf8'), prive, fichier)
}

const { rewrites: [rewrite], functions } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))
assert.equal(rewrite.destination, '/')
assert.match(rewrite.source, /^\/:path\(.+\)$/)
const spa = new RegExp(`^/${rewrite.source.slice(7, -1)}$`)
for (const p of ['/', '/contact', '/restaurant-scolaire', '/route-inconnue', '/docs/DossierInscription.pdf']) {
  assert(spa.test(p), p)
}
for (const p of ['/api/recette-neon', '/api/recette-blob', '/api/recette-blob/']) {
  assert(!spa.test(p), p)
}
assert.deepEqual(functions, {
  'api/recette-neon.js': { regions: ['fra1'] },
  'api/recette-blob.js': { regions: ['fra1'] }
})
console.log('Build public : 9 PDF identiques, aucun module de sonde livré, routage et région déclarés conformes.')
