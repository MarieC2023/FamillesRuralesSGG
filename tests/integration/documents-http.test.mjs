import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { monterDocuments } from '../../server/documents/montage.js'
import { COOKIE_SESSION } from '../../server/auth/cookies.js'
import { lireJournalComptes } from '../../server/auth/journal.js'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { id, portMemoire } from '../documents/fixtures.mjs'
import { expireLe, pdfVierge, preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'

test('HTTP local : neuf alias, refus stricts, permissions et Cron indépendant', async t => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const port = portMemoire(catalogue)
  let panneBlob = false
  let panneAuth = false
  let lecturesAuth = 0
  let ouverturesBlob = 0
  let ouverturesPurge = 0
  let pannePostgres = false
  let admin = false
  let maintenant = '2026-12-10T13:00:00Z'
  const empreinte = 'recette-cron-synthetique-isolee-1234567'
  const runtime = {
    auth: { api: { async getSession({ headers }) {
      if (!headers.get('cookie')?.includes(COOKIE_SESSION + '=manager')) return null
      return { user: { id: id(51) }, session: { id: id(52), userId: id(51),
        createdAt: new Date(Date.now() - 10_000), expiresAt: new Date(Date.now() + 60_000) } }
    } } },
    pool: { async query() { return { rows: [{
      user_id: id(51), session_id: id(52), revision_acces: 1, etat: 'actif', role: admin ? 'ADMIN' : 'MANAGER', usage: 'metier'
    }] } } }
  }
  let traiter
  const hote = creerHoteDocumentaire({ routes: request => traiter(request), racine: process.env.FR_CANDIDAT_DIST ?? 'dist' })
  hote.listen(0, '127.0.0.1')
  await once(hote, 'listening')
  t.after(() => new Promise(resolve => hote.close(resolve)))
  const origine = 'http://127.0.0.1:' + hote.address().port
  const options = {
    origine, cleSession: new Uint8Array(32).fill(7), secretCron: empreinte, horloge: () => maintenant,
    chargerAuth: () => { lecturesAuth++; if (panneAuth) throw new Error('détail indisponible'); return runtime },
    ouvrirStockage: () => {
      ouverturesBlob++
      if (panneBlob) throw new Error('erreur fournisseur non publique')
      return { ...port, modeCatalogue: 'v3', async lireFichier(pathname) {
        const contenu = octets.get(pathname)
        return contenu ? new Response(contenu).body : null
      } }
    },
    lireEvenementsComptes: optionsLecture => lireJournalComptes({
      async query(sql, parametres) {
        if (pannePostgres) throw new Error('détail non public')
        assert.match(sql, /FROM app_journal\.comptes/)
        assert.deepEqual(parametres, [100])
        return { rows: [
          { id: id(93), at: '2026-09-10T13:00:00Z', action: 'compte_cree', acteur: id(51), cible: id(54) },
          { id: id(92), at: maintenant, action: 'compte_cree', acteur: id(51), cible: id(53) },
          { id: id(91), at: maintenant, action: 'jeton_emis', acteur: id(51), cible: id(53) }
        ] }
      }
    }, optionsLecture),
    ouvrirPurge: () => {
      ouverturesPurge++
      if (pannePostgres) throw new Error('détail non public')
      return { async connect() { return { release() {}, async query(sql) {
        if (sql.includes('pg_try_advisory_xact_lock')) return { rows: [{ disponible: true }] }
        return { rowCount: sql.includes('DELETE') ? 1 : 0 }
      } } } }
    }
  }
  traiter = monterDocuments(options)
  const lire = (chemin, options) => fetch(origine + chemin, { ...options, redirect: 'error' })
  assert.equal((await lire('/')).status, 200)
  assert.equal((await lire('/api/absente')).status, 404)
  assert.equal((await lire('/docs/inconnu.pdf')).status, 404)
  assert.equal((await lire('/DOCS/RegleDeVie.pdf')).status, 404)
  assert.equal((await lire('/docs%2fRegleDeVie.pdf')).status, 404)
  panneAuth = true
  for (const nom of Object.values(EMPLACEMENTS)) {
    const reponse = await lire('/docs/' + nom)
    assert.equal(reponse.status, 200, nom)
    assert.equal(reponse.headers.get('content-disposition'), 'attachment')
    assert.equal(reponse.headers.get('cache-control'), 'no-store')
    assert.deepEqual(Buffer.from(await reponse.arrayBuffer()), pdfVierge())
  }
  assert.equal(lecturesAuth, 0)
  assert.equal((await lire('/api/admin/documents')).status, 503)
  panneAuth = false
  assert.equal((await lire('/api/admin/documents')).status, 403)
  const manager = { cookie: COOKIE_SESSION + '=manager' }
  const liste = await (await lire('/api/admin/documents', { headers: manager })).json()
  assert(liste.length && liste.every(doc => doc.category.startsWith('restauration.')))
  assert.equal((await lire('/api/admin/documents/' + id(5), { headers: manager })).status, 404)
  const creer = (category, origin, operation) => lire('/api/admin/documents', {
    method: 'POST', headers: { ...manager, origin, 'content-type': 'application/json', 'idempotency-key': id(operation) },
    body: JSON.stringify({ documentId: id(81), title: 'Document HTTP synthétique', altText: null, category, slot: null })
  })
  assert.equal((await creer('restauration.menus', 'https://etranger.invalid', 82)).status, 403)
  assert.equal((await creer('loisirs.camps', origine, 83)).status, 404)
  assert.equal((await creer('restauration.menus', origine, 84)).status, 201)
  assert.equal((await creer('restauration.menus', origine, 84)).status, 201)

  const lireJournal = () => lire('/api/admin/journal', { headers: manager })
  const avantJournal = ouverturesBlob
  assert.equal((await lireJournal()).status, 403)
  assert.equal(ouverturesBlob, avantJournal)
  const rubriques = '/api/admin/rubriques'
  const changerRubrique = origin => lire(rubriques, { method: 'POST',
    headers: { ...manager, origin, 'content-type': 'application/json', 'idempotency-key': id(182) },
    body: JSON.stringify({ action: 'enregistrer_rubrique', id: id(181), revision: port.lireEtat().revision,
      rubrique: { titre: 'Rubrique synthétique', rang: 0, visible: true, debut: null, fin: null } })
  })
  assert.equal((await lire(rubriques, { headers: manager })).status, 403)
  assert.equal((await changerRubrique(origine)).status, 403)
  admin = true
  assert.equal((await changerRubrique('https://etranger.invalid')).status, 403)
  assert.equal((await changerRubrique(origine)).status, 200)
  assert.equal((await (await lire(rubriques, { headers: manager })).json()).rubriques[id(181)].titre, 'Rubrique synthétique')
  assert.deepEqual(await (await lire('/api/documents?emplacement=loisirs')).json(), { publications: [], rubriques: [] })
  assert.equal((await lire('/api/documents?emplacement=interdit')).status, 404)
  assert.equal((await lire(rubriques + '?date=incorrecte', { headers: manager })).status, 400)
  const complet = await (await lireJournal()).json()
  assert.equal(complet.comptes, true)
  assert.equal(complet.documents, true)
  assert(complet.journal.some(event => event.id === id(92)))
  assert(complet.journal.some(event => event.id === id(84)))
  assert(!complet.journal.some(event => event.id === id(91) || event.id === id(93)))
  pannePostgres = true
  assert.equal((await (await lireJournal()).json()).comptes, false)
  pannePostgres = false
  admin = false

  // Programmer une version suivante et contrôler les bornes par une vraie lecture HTTP.
  const source = await port.lireCatalogue({ origine: true })
  const menu = source.catalogue.documents[id(1)]
  menu.draft = { title: 'Version programmée synthétique', altText: menu.current.altText, fileId: menu.current.fileId }
  await port.ecrireCatalogue(source.catalogue, { ifMatch: source.etag })
  const startAt = '2026-12-10T14:00:00Z'
  const endAt = '2026-12-10T15:00:00Z'
  const programmer = await lire('/api/admin/documents/actions', {
    method: 'POST', headers: { ...manager, origin: origine, 'content-type': 'application/json', 'idempotency-key': id(86) },
    body: JSON.stringify({ action: 'publier', documentId: id(1), version: 1, startAt, endAt })
  })
  assert.equal(programmer.status, 200)
  const titreMenu = async () => (await (await lire('/api/documents?categorie=restauration.menus')).json())
    .find(doc => doc.id === id(1))?.title
  assert.notEqual(await titreMenu(), 'Version programmée synthétique')
  maintenant = startAt
  assert.equal(await titreMenu(), 'Version programmée synthétique')
  maintenant = endAt
  assert.equal(await titreMenu(), undefined)
  assert.equal((await lire('/api/documents/' + id(1))).status, 404)

  const [expirant, retire, corbeille] = Object.entries(catalogue.documents).filter(([, doc]) => doc.slot)
  const { catalogue: edition, etag } = await port.lireCatalogue({ origine: true })
  edition.documents[expirant[0]].current.endAt = expireLe
  edition.documents[retire[0]].withdrawnAt = maintenant
  edition.documents[corbeille[0]].trash = { trashedAt: maintenant }
  maintenant = expireLe
  await port.ecrireCatalogue(edition, { ifMatch: etag })
  for (const [documentId, doc] of [expirant, retire, corbeille]) {
    const alias = '/docs/' + EMPLACEMENTS[doc.slot]
    assert.equal((await lire(alias)).status, 404, alias)
    assert.equal((await lire(alias, { method: 'HEAD' })).status, 404, alias)
    assert.equal((await lire('/api/documents/' + documentId)).status, 404)
  }
  const cheminCron = '/api/maintenance/quotidienne'
  const avant = ouverturesBlob
  assert.equal((await lire(cheminCron)).status, 404)
  assert.equal(ouverturesPurge, 0)
  assert.equal(ouverturesBlob, avant)
  const headers = { authorization: 'Bearer ' + empreinte }
  panneBlob = true
  assert.equal((await lire('/api/documents?categorie=administratif')).status, 503)
  assert.equal((await lire('/docs/RegleDeVie.pdf')).status, 503)
  const partiel = await lire(cheminCron, { headers })
  assert.equal(partiel.status, 503)
  const bilan = await partiel.json()
  assert.equal(bilan.blob, 'echec')
  assert.notEqual(bilan.postgres, 'echec')
  assert.equal(ouverturesPurge, 1)
  panneBlob = false
  pannePostgres = true
  const autrePartiel = await lire(cheminCron, { headers })
  assert.equal(autrePartiel.status, 503)
  const autreBilan = await autrePartiel.json()
  assert.equal(autreBilan.postgres, 'echec')
  assert.notEqual(autreBilan.blob, 'echec')
  pannePostgres = false
  assert.equal((await lire(cheminCron, { headers })).status, 200)

  // En cas de retour arrière applicatif, conserver le catalogue actuel, geler les écritures et les purges.
  const catalogueSecours = await port.lireCatalogue({ origine: true })
  catalogueSecours.catalogue.schemaVersion = 3
  await port.ecrireCatalogue(catalogueSecours.catalogue, { ifMatch: catalogueSecours.etag })
  traiter = monterDocuments({ ...options, lectureSeule: true })
  assert.equal((await lire('/')).status, 200)
  assert.equal((await lire('/docs/RegleDeVie.pdf')).status, 200)
  for (const [documentId, doc] of [expirant, retire, corbeille]) {
    assert.equal((await lire('/docs/' + EMPLACEMENTS[doc.slot])).status, 404)
    assert.equal((await lire('/api/documents/' + documentId)).status, 404)
  }
  const dernier = port.traces.filter(trace => trace === 'ecriture-conditionnelle').length
  const ouverturesAvantGel = ouverturesBlob
  assert.equal((await creer('restauration.menus', origine, 85)).status, 503)
  assert.equal((await lire('/api/documents/retour-depot-direct', { method: 'POST' })).status, 503)
  assert.equal((await changerRubrique(origine)).status, 503)
  assert.equal(ouverturesBlob, ouverturesAvantGel)
  assert.equal((await lire(cheminCron)).status, 404)
  assert.equal((await lire(cheminCron, { headers })).status, 503)
  assert.equal(port.traces.filter(trace => trace === 'ecriture-conditionnelle').length, dernier)
})
