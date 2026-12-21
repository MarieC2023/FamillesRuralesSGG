import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { hashPassword } from 'better-auth/crypto'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { imagesEditoriales } from '../../shared/contenu-editorial.js'
import { ouvrirOptimiseurPortraitLocal } from '../../scripts/documents/portraits-equipe-locaux.mjs'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

const empreinte = valeur => createHash('sha256').update(valeur).digest('hex')
const empreinteJson = valeur => empreinte(JSON.stringify(valeur))
const equipe = '/api/admin/equipe'
const benevoles = '/api/admin/benevoles'
const publicEquipe = '/api/documents/equipe'
const publicBenevoles = '/api/documents/benevoles'

test('secours HTTP sur la copie restaurée, puis reprise normale', { timeout: 120_000 }, async t => {
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'copie-restauree-secours-http')
  const audit = ouvrirPoolPostgresLocal('postgres')
  t.after(() => audit.end())
  const { rows } = await audit.query(`SELECT n.nspname AS schema,c.relname AS nom FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%' ORDER BY 1,2`)
  assert.equal(rows.length, 21)
  async function relever() {
    const sorties = {}
    for (const { schema, nom } of rows) {
      assert(/^[a-zA-Z0-9_]+$/.test(schema) && /^[a-zA-Z0-9_]+$/.test(nom))
      const { rows: [ligne] } = await audit.query(`SELECT count(*)::text AS lignes,
        encode(sha256(convert_to(coalesce(string_agg(h,'' ORDER BY h),''),'UTF8')),'hex') AS sha
        FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') AS h FROM "${schema}"."${nom}" t) AS preuve`)
      sorties[schema + '.' + nom] = ligne
    }
    return sorties
  }
  const budget = await audit.query('SELECT budget_octets FROM app_auth.parametres_maintenance WHERE singleton')
  assert.equal(Number(budget.rows[0].budget_octets), 800_000_000)
  const readonly = ouvrirPoolPostgresLocal('postgres', { lectureSeule: true })
  try {
    assert.equal((await readonly.query('SHOW transaction_read_only')).rows[0].transaction_read_only, 'on')
    await assert.rejects(readonly.query('UPDATE recette_locale.catalogue SET contenu = contenu WHERE false'), { code: '25006' })
  } finally { await readonly.end() }
  const acteur = randomUUID()
  const username = 'preuve_' + randomBytes(6).toString('hex')
  const password = 'Fixture!' + randomBytes(24).toString('hex')
  const client = await audit.connect()
  try {
    await client.query('BEGIN')
    await client.query(`INSERT INTO app_auth."user" (id,name,email,"emailVerified",username,"displayUsername")
      VALUES ($1,'Direction de qualification',$2,false,$3,$3)`, [acteur, username + '@exemple.invalid', username])
    await client.query(`INSERT INTO app_auth.account (id,"accountId","providerId","userId",password,"updatedAt")
      VALUES ($1,$2::uuid::text,'credential',$2::uuid,$3,clock_timestamp())`, [randomUUID(), acteur, await hashPassword(password)])
    await client.query(`INSERT INTO app_auth.profil_securite (user_id,role_metier,etat,enrollement_requis)
      VALUES ($1,'ADMIN','actif',false)`, [acteur])
    await client.query('COMMIT')
  } catch (erreur) {
    await client.query('ROLLBACK')
    throw erreur
  } finally { client.release() }

  const options = { config: configCandidat(), persistant: true, baseExistante: true, optimiserPortrait: await ouvrirOptimiseurPortraitLocal() }
  let serveur = await lancerCandidatPostgresLocal(options)
  t.after(() => serveur?.fermer())
  let cookie = ''
  async function requete(chemin, { corps, statut = 200, methode = corps ? 'POST' : 'GET', prive = false } = {}) {
    const reponse = await fetch(serveur.origine + chemin, {
      method: methode,
      headers: { origin: serveur.origine, ...(prive && { cookie }), ...(corps && {
        'content-type': 'application/json', 'idempotency-key': randomUUID()
      }) },
      body: corps ? JSON.stringify(corps) : undefined
    })
    assert.equal(reponse.status, statut, chemin)
    return reponse
  }
  const lire = async (chemin, prive = false) => (await requete(chemin, { prive })).json()
  async function changerMode(secoursPublic) {
    const ancien = serveur
    serveur = null
    await ancien.fermer()
    serveur = await lancerCandidatPostgresLocal({ ...options, secoursPublic })
  }
  const connexion = await requete('/api/auth/sign-in/username', { corps: { username, password } })
  cookie = connexion.headers.getSetCookie().map(entree => entree.split(';')[0]).join('; ')
  assert(cookie)
  const membre = (await lire(equipe, true)).membres.find(item => item.publie && !item.corbeilleLe)
  assert(membre)
  const marque = 'Qualification du secours ' + randomUUID()
  const image = await readFile(new URL('../../src/assets/benevoles2.webp', import.meta.url))
  const portrait = { mediaType: 'image/webp', base64: image.toString('base64') }
  const { version } = await (await requete(equipe, { prive: true, corps: { action: 'modifier', id: membre.id, version: membre.version,
    prenom: membre.prenom, fonction: marque, citation: null, visible: true, portrait } })).json()
  const equipePubliee = await lire(publicEquipe)
  const publie = equipePubliee.membres.find(item => item.id === membre.id)
  assert.equal(publie.fonction, marque)
  await requete(equipe, { prive: true, corps: { action: 'recuperer_version', id: membre.id, version } })
  assert.equal(empreinteJson(await lire(publicEquipe)), empreinteJson(equipePubliee))
  const ficheBrouillon = (await lire(equipe, true)).membres.find(item => item.id === membre.id)
  assert(ficheBrouillon.brouillon)

  let edition = await lire(benevoles, true)
  if (!edition.version) {
    await requete(benevoles, { prive: true, corps: { action: 'initialiser', version: 0 } })
    edition = await lire(benevoles, true)
  }
  const publicInitial = empreinteJson(await lire(publicBenevoles))
  const section = edition.page.sections.find(item => item.visible && item.images.length < 6)
  assert(section)
  await requete(benevoles + '/image', { prive: true, corps: {
    sectionId: section.id, alt: marque, source: portrait, version: edition.version
  } })
  const { version: versionImage, page } = await lire(benevoles, true)
  const images = imagesEditoriales(page)
  const imageMasquee = images.find(entree => entree.image.alt === marque).image
  const ancienneURL = publicBenevoles + '/image/' + imageMasquee.reference
  const texte = page.sections.find(item => item.id === section.id)
  texte.imagesVisibles = true
  texte.blocs.push({ type: 'p', fragments: [{ texte: marque, souligne: true, gras: true }] })
  page.ordreImages = images.map(({ cle }) => cle).reverse()
  const sauvegarde = await (await requete(benevoles, { prive: true, corps: { action: 'enregistrer', version: versionImage, page } })).json()
  assert.equal(empreinteJson(await lire(publicBenevoles)), publicInitial)
  await requete(benevoles, { prive: true, corps: { action: 'publier', version: sauvegarde.version } })
  await (await requete(ancienneURL)).arrayBuffer()
  imageMasquee.visible = false
  let avantDernier = await lire(benevoles, true)
  const masque = await (await requete(benevoles, { prive: true, corps: { action: 'enregistrer', version: avantDernier.version, page } })).json()
  await requete(benevoles, { prive: true, corps: { action: 'publier', version: masque.version } })
  await requete(ancienneURL, { statut: 404 })
  const benevolesPublie = await lire(publicBenevoles)
  assert(!imagesEditoriales(benevolesPublie.page).some(({ image: item }) => item.reference === imageMasquee.reference))
  avantDernier = await lire(benevoles, true)
  page.titre = marque
  await requete(benevoles, { prive: true, corps: { action: 'enregistrer', version: avantDernier.version, page } })
  const avantSecours = await relever()
  const catalogue = empreinteJson(await serveur.releverCatalogue())
  const portraitPublic = empreinte(Buffer.from(await (await requete(publie.photo)).arrayBuffer()))

  await changerMode(true)
  assert.equal((await requete('/')).status, 200)
  assert.match(await (await requete('/administration', { statut: 503 })).text(), /Espace de gestion temporairement indisponible/)
  assert.equal(empreinteJson(await lire(publicEquipe)), empreinteJson(equipePubliee))
  assert.equal(empreinteJson(await lire(publicBenevoles)), empreinteJson(benevolesPublie))
  assert.equal(empreinte(Buffer.from(await (await requete(publie.photo)).arrayBuffer())), portraitPublic)
  await requete(ancienneURL, { statut: 404 })
  for (const api of [equipe, benevoles, '/api/auth/get-session', '/api/admin/comptes', '/api/admin/documents/maintenance']) {
    await requete(api, { prive: true, statut: 403 })
  }
  for (const chemin of [equipe, benevoles, benevoles + '/image', '/api/auth/sign-in/username',
    '/api/admin/comptes', '/api/admin/documents/actions', '/api/documents/retour-depot-direct', '/api/maintenance/quotidienne']) {
    const reponse = await requete(chemin, { prive: true, statut: 503, methode: 'POST' })
    assert.deepEqual(await reponse.json(), { erreur: 'ECRITURES_SUSPENDUES' })
  }
  assert.equal(Object.keys(EMPLACEMENTS).length, 9)
  for (const nom of Object.values(EMPLACEMENTS)) {
    const pdf = await requete('/docs/' + nom)
    assert.equal(empreinte(Buffer.from(await pdf.arrayBuffer())), empreinte(await readFile(new URL('../../public/docs/' + nom, import.meta.url))), nom)
  }
  assert.deepEqual(await relever(), avantSecours)

  await changerMode(false)
  assert.equal(empreinteJson(await serveur.releverCatalogue()), catalogue)
  assert.deepEqual(await relever(), avantSecours)
  const conserve = await lire(benevoles, true)
  assert.equal(conserve.page.titre, marque)
  assert((await lire(equipe, true)).membres.some(item => item.id === membre.id && item.brouillon))
  await requete(benevoles, { prive: true, corps: { action: 'reprendre_publication', version: conserve.version } })
  assert.equal(empreinteJson(await lire(publicBenevoles)), empreinteJson(benevolesPublie))
})
