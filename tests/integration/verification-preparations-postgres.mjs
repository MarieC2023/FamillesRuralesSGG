import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { promisify } from 'node:util'
import { randomUUID, createHash } from 'node:crypto'
import { test } from 'node:test'
import { ouvrirPoolPostgresLocal as ouvrir } from './ouvrir-pool-preparations-local.mjs'
import { creerPreparationsPostgres } from '../../server/documents/preparations-postgres.js'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { documentaire, id, portMemoire } from '../documents/fixtures.mjs'
import { creerCompositionPersistanteLocale } from './composition-persistante-locale.mjs'

function piece(nom, usage = 'visuel') {
  const octets = Buffer.from('original de qualification ' + nom)
  return { id:randomUUID(), nom, usage, type:'application/pdf', nombrePages:2, octets,
    sha256:createHash('sha256').update(octets).digest('hex'),
    derives:usage === 'visuel' ? [1,2].map(numero => ({ numero, octets:Buffer.from('page ' + numero) })) : [] }
}

test('reprise, concurrence, ordre, gel et purge avec deux pools PostgreSQL indépendants', async t => {
  const pool = ouvrir()
  const second = ouvrir()
  let premierFerme = false
  t.after(async () => {
    if (!premierFerme) await pool.end()
    await second.end()
  })
  const a = creerPreparationsPostgres(pool)
  const b = creerPreparationsPostgres(second)
  const contexte = { acteur:randomUUID(), documentId:randomUUID(), version:1, scopeKey:'a'.repeat(64) }
  const pdf = piece('planning.pdf')
  const annexe = piece('coupon.pdf', 'annexe')

  const courses = await Promise.all([a.enregistrerPiece(contexte,pdf), b.enregistrerPiece(contexte,pdf)])
  assert.deepEqual(courses.map(v=>v.revision),[1,1])
  const etat = await b.enregistrerPiece(contexte,annexe)
  assert.deepEqual(etat.annexes,[annexe.id])
  assert.deepEqual(await a.lirePage(contexte,pdf.id,2),pdf.derives[1].octets)
  const service = ouvrir('fr_recette_service')
  t.after(() => service.end())
  await assert.rejects(service.query('SELECT 1 FROM app_preparation.dossier'),{ code:'42501' })
  await assert.rejects(second.query('SELECT 1 FROM app_auth.profil_securite'),{ code:'42501' })
  const autre = { ...contexte, scopeKey:'b'.repeat(64) }
  assert.deepEqual((await b.lire(autre)).fichiers,[])
  await assert.rejects(b.lirePage(autre,pdf.id,2),{ code:'DOCUMENT_INDISPONIBLE' })
  await assert.rejects(b.lirePage({ ...contexte, acteur:randomUUID() },pdf.id,2),{ code:'DOCUMENT_INDISPONIBLE' })
  await assert.rejects(b.lirePage({ ...contexte, version:2 },pdf.id,2),{ code:'DOCUMENT_INDISPONIBLE' })

  const [une,deux] = etat.pages
  const demande = { revision:etat.revision, fichiers:[pdf.id,annexe.id],
    pages:[deux,{ ...une, retiree:true }], annexes:[annexe.id] }
  const reponses = await Promise.allSettled([a.ordonner(contexte,demande), b.ordonner(contexte,demande)])
  assert.equal(reponses.filter(v=>v.status === 'fulfilled').length,1)
  assert.equal(reponses.find(v=>v.status === 'rejected').reason.code,'CONFLIT_VERSION')
  await pool.end()
  premierFerme = true
  const programme = `
    import { ouvrirPoolPostgresLocal } from './tests/integration/ouvrir-pool-preparations-local.mjs'
    import { creerPreparationsPostgres } from './server/documents/preparations-postgres.js'
    const pool = ouvrirPoolPostgresLocal()
    try {
      const etat = await creerPreparationsPostgres(pool).lire(JSON.parse(process.argv[1]))
      console.log(JSON.stringify(etat))
    } finally { await pool.end() }
  `
  const { stdout } = await promisify(execFile)(process.execPath,[
    '--input-type=module','-e',programme,JSON.stringify(contexte)
  ],{ timeout:5000, maxBuffer:16_384, windowsHide:true })
  const reprise = JSON.parse(stdout)
  assert.deepEqual(await b.lire(contexte),reprise)
  assert.deepEqual(reprise.pages,demande.pages)
  assert.deepEqual(reprise.fichiers.map(f=>f.id),[pdf.id,annexe.id])
  const operation = { ...contexte, operationId:randomUUID() }
  const commande = await b.figer(operation,reprise.revision)
  assert.deepEqual(commande.pages,[{ fichier:pdf.id, numero:2 }])
  assert.deepEqual(await b.figer(operation,reprise.revision),commande)
  await assert.rejects(b.figer({ ...operation,operationId:randomUUID() },reprise.revision),{ code:'CONFLIT_VERSION' })
  assert.deepEqual((await b.sources(operation,commande)).map(f=>f.octets),[pdf.octets,annexe.octets])
  await assert.rejects(b.ordonner(contexte,{ ...demande,revision:reprise.revision }),{ code:'CONFLIT_VERSION' })
  await assert.rejects(b.recommencer(contexte),{ code:'CONFLIT_VERSION' })

  const { rows:[dates] } = await second.query(`SELECT extract(epoch FROM expiration-creation) AS duree
    FROM app_preparation.dossier WHERE acteur = $1`,[contexte.acteur])
  assert(Number(dates.duree) >= 1800 && Number(dates.duree) <= 7200)
  await assert.rejects(second.query("UPDATE app_preparation.dossier SET expiration = creation + interval '3 hours' WHERE acteur = $1",
    [contexte.acteur]),{ code:'23514' })
  await assert.rejects(second.query('UPDATE app_preparation.dossier SET creation = now() WHERE acteur = $1',
    [contexte.acteur]),{ code:'42501' })
  await assert.rejects(second.query('UPDATE app_preparation.piece SET original = original WHERE acteur = $1',
    [contexte.acteur]),{ code:'42501' })
  await second.query("UPDATE app_preparation.dossier SET expiration = clock_timestamp() - interval '1 second' WHERE acteur = $1",
    [contexte.acteur])
  await assert.rejects(b.lire(contexte),{ code:'PREPARATION_EXPIREE' })
  await assert.rejects(b.lirePage(contexte,pdf.id,2),{ code:'DOCUMENT_INDISPONIBLE' })
  assert.equal(await b.purger(),1)
  assert.equal((await second.query('SELECT count(*)::integer AS total FROM app_preparation.piece WHERE acteur = $1',
    [contexte.acteur])).rows[0].total,0)
})

test('le rendu validé est repris sur une autre instance sans recalculer la pièce', async t => {
  const premier = ouvrir()
  const second = ouvrir()
  const contexte = { acteur:randomUUID(), scopeKey:'a'.repeat(64), documentId:id(1), version:1,
    autoriser:async () => true }
  t.after(async () => {
    await second.query('DELETE FROM app_preparation.dossier WHERE acteur = $1',[contexte.acteur])
    await Promise.all([premier.end(), second.end()])
  })
  const catalogue = documentaire()
  catalogue.documents[id(1)].draft = { title:'Brouillon de qualification', fileId:null, altText:null }
  const stockage = portMemoire(catalogue)
  const fichier = process.env.FR_PDF_MESURE_LOCALE
  const entree = piece(fichier ? basename(fichier) : 'fixture.pdf')
  if (fichier) entree.octets = await readFile(fichier)
  const rendu = fichier ? await ouvrirQualificationPdf() : async () => entree
  const profil = rendu.profilRendu ?? 'a'.repeat(64)
  let conversions = 0
  const debutRendu = Promise.withResolvers()
  const poursuivre = Promise.withResolvers()
  const a = creerCompositionPersistanteLocale(async (octets,usage) => {
    conversions++
    debutRendu.resolve()
    await poursuivre.promise
    return rendu(octets,usage)
  },premier,profil)
  const b = creerCompositionPersistanteLocale(async () => assert.fail('Le rendu ne doit pas être relancé'),second,profil)
  const lireExpiration = async () => (await second.query(
    'SELECT expiration::text FROM app_preparation.dossier WHERE acteur = $1', [contexte.acteur])).rows[0].expiration
  const premierDepot = a.preparer(stockage,contexte,entree)
  try {
    await Promise.race([debutRendu.promise, premierDepot])
    await assert.rejects(b.preparer(stockage,contexte,entree),{ code:'PLAFOND_DEPOTS_ATTEINT' })
  } finally { poursuivre.resolve() }
  const debut = performance.now()
  const original = await premierDepot
  const fin = performance.now()
  const expiration = await lireExpiration()
  assert.deepEqual(await b.preparer(stockage,contexte,entree),original)
  assert.equal(await lireExpiration(),expiration)
  const apresRejeu = performance.now()
  assert.equal(conversions,1)
  const autreProfil = creerCompositionPersistanteLocale(async () => assert.fail('Profil divergent'),second,'b'.repeat(64))
  await assert.rejects(autreProfil.preparer(stockage,contexte,entree),{ code:'CONFLIT_VERSION' })
  await assert.rejects(b.preparer(stockage,contexte,{ ...entree, octets:Buffer.from('autre fichier') }),{ code:'CONFLIT_VERSION' })
  await assert.rejects(b.preparer(stockage,contexte,{ ...entree, usage:'annexe' }),{ code:'CONFLIT_VERSION' })
  await assert.rejects(b.preparer(stockage,contexte,{ ...entree, nom:'autre.pdf' }),{ code:'CONFLIT_VERSION' })
  await assert.rejects(b.preparer(stockage,{ ...contexte, autoriser:async () => false },entree),{ code:'DOCUMENT_INDISPONIBLE' })
  if (fichier) t.diagnostic(JSON.stringify({ renduEtDepotMs:Math.round(fin-debut), rejeuMs:Math.round(apresRejeu-fin), conversions }))

  const nouvellePiece = piece('apres-erreur.pdf')
  const panne = creerCompositionPersistanteLocale(async () => { throw Error('RENDU_INTERROMPU') },premier,profil)
  await assert.rejects(panne.preparer(stockage,contexte,nouvellePiece),{ message:'RENDU_INTERROMPU' })
  const reprise = creerCompositionPersistanteLocale(async () => nouvellePiece,second,profil)
  assert.equal((await reprise.preparer(stockage,contexte,nouvellePiece)).revision,original.revision + 1)
})
