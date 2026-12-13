import assert from 'node:assert/strict'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { activerAvecCode, emettreActivation, revoquerActivation } from '../../server/auth/activation-code.js'
import { dansTransaction } from '../../server/auth/transaction.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

async function inviter(pool, role = 'MANAGER') {
  const id = randomUUID()
  const identifiant = 't_' + id.replaceAll('-', '').slice(0,20)
  await pool.query(`
    INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername")
    VALUES ($1,'Fixture locale',$2,false,$3,$3)
  `, [id,id+'@comptes.invalid',identifiant])
  await pool.query("INSERT INTO app_auth.profil_securite (user_id, role, etat) VALUES ($1,$2,'invite')",[id,role])
  return id
}

test('activation persistante, rotation, concurrence et consommation atomique', async t => {
  const premier = ouvrirPoolPostgresLocal('fr_recette_service')
  const deuxieme = ouvrirPoolPostgresLocal('fr_recette_service')
  const audit = ouvrirPoolPostgresLocal('postgres')
  let ferme = false
  t.after(async () => {
    if (!ferme) await premier.end()
    await deuxieme.end()
    await audit.end()
  })
  const cle = randomBytes(32)
  const config = { limiteSecret:randomBytes(32), maxCompteurs:4096 }
  const id = await inviter(premier, 'ADMIN')
  const secretDeRecette = 'mot de passe permanent uniquement fictif'
  let demandesHachage = 0
  const choix = async () => { demandesHachage++; return hashPassword(secretDeRecette) }
  const emettre = (pool, titulaire) => dansTransaction(pool, client => emettreActivation(client, cle, titulaire))
  const ancien = await emettre(premier,id)
  assert(/^[0-9]{4}-[0-9]{4}$/.test(ancien.code))
  assert.equal(ancien.validiteSecondes,172800)
  const faux = ancien.code === '0000-0000' ? '0000-0001' : '0000-0000'
  const tentative = (pool, ip, invitation, code) => activerAvecCode(pool,{
    config, cle, ip, reference:invitation.reference, code, choisirMotDePasse:choix
  })
  const essais = await Promise.all(Array.from({ length:7 }, (_, index) =>
    tentative(index % 2 ? premier : deuxieme, '192.0.2.'+(index+1), ancien, faux)))
  assert.equal(essais.filter(resultat=>resultat.etat === 'invalide').length,5)
  assert.equal(essais.filter(resultat=>resultat.etat === 'limite').length,2)
  await premier.end()
  ferme = true
  const bloque = await tentative(deuxieme,'192.0.2.10',ancien,ancien.code)
  assert.equal(bloque.etat,'limite')
  assert(bloque.attente > 0 && bloque.attente <= 1800)
  assert.equal(demandesHachage,0)

  const revoque = await emettre(deuxieme,id)
  await dansTransaction(deuxieme, client => revoquerActivation(client,id))
  assert.equal((await tentative(deuxieme,'192.0.2.11',revoque,revoque.code)).etat,'invalide')
  const invitation = await emettre(deuxieme,id)
  assert.notEqual(invitation.reference,ancien.reference)

  const { rows:[stocke] } = await deuxieme.query(`SELECT empreinte, extract(epoch FROM expire_le-emis_le) AS duree
    FROM app_auth.code_activation WHERE id = $1`,[invitation.reference])
  assert.equal(stocke.empreinte.length,32)
  const empreinteAttendue = createHmac('sha256',cle).update(JSON.stringify([
    'activation:v1',invitation.reference,id,invitation.code.replace('-','')
  ])).digest()
  assert.deepEqual(stocke.empreinte,empreinteAttendue)
  assert(Number(stocke.duree) > 172799 && Number(stocke.duree) <= 172800)
  await assert.rejects(deuxieme.query('UPDATE app_auth.code_activation SET empreinte = empreinte WHERE id = $1',
    [invitation.reference]),{ code:'42501' })

  const activateurs = await Promise.all([tentative(deuxieme,'192.0.2.12',invitation,invitation.code),
    tentative(deuxieme,'192.0.2.13',invitation,invitation.code.replace('-',''))])
  assert.deepEqual(activateurs.map(x=>x.etat).sort(),['active','invalide'])
  assert.equal((await tentative(deuxieme,'192.0.2.14',invitation,invitation.code)).etat,'invalide')
  const { rows:[resultat] } = await deuxieme.query(`SELECT p.etat, p.revision_acces, a.password,
    p.user_id
    FROM app_auth.profil_securite p JOIN app_auth.account a ON p.user_id = a."userId" WHERE p.user_id = $1`,[id])
  assert.equal(resultat.etat,'actif')
  assert.equal(resultat.revision_acces,1)
  await assert.rejects(deuxieme.query('SELECT count(*) FROM app_auth.journal_securite'),{ code:'42501' })
  const { rows:[journal] } = await audit.query("SELECT count(*)::integer AS total FROM app_auth.journal_securite WHERE cible_id = $1 AND action = 'compte_active'",[id])
  assert.equal(journal.total,1)
  assert(await verifyPassword({ hash:resultat.password, password:secretDeRecette }))
  const adminPlus = await inviter(deuxieme,'SUPER_ADMIN')
  assert.equal(await emettre(deuxieme,adminPlus),null)

  const expire = await inviter(deuxieme)
  const reference = randomUUID()
  const chiffres = '12345678'
  const empreinte = createHmac('sha256',cle).update(JSON.stringify(['activation:v1',reference,expire,chiffres])).digest()
  await deuxieme.query(`INSERT INTO app_auth.code_activation
    (id, titulaire_id, revision_acces, empreinte, emis_le, expire_le)
    VALUES ($1,$2,0,$3,now() - interval '49 hours',now() - interval '1 hour')`,[reference,expire,empreinte])
  assert.equal((await tentative(deuxieme,'192.0.2.15',{ reference },chiffres)).etat,'invalide')
})

test('le plafond global couvre des références et des origines distinctes', async t => {
  const pool = ouvrirPoolPostgresLocal('fr_recette_service')
  t.after(() => pool.end())
  const config = { limiteSecret:randomBytes(32), maxCompteurs:4096 }
  const cle = randomBytes(32)
  const tenter = (reference, code, index) => activerAvecCode(pool,{
    cle, config, ip:'198.51.100.'+(index+1), reference, code,
    choisirMotDePasse:() => assert.fail('Aucun hachage de mot de passe sans code vérifié')
  })
  const inconnues = await Promise.all(Array.from({ length:31 }, (_, index) => tenter(randomUUID(),'0000-0000',index)))
  assert(inconnues.every(resultat => resultat.etat === 'invalide'))
  const invitations = []
  for (let index = 0; index < 31; index++) {
    const titulaire = await inviter(pool)
    invitations.push(await dansTransaction(pool, client => emettreActivation(client,cle,titulaire)))
  }
  const reponses = await Promise.all(invitations.map(({ reference, code }, index) =>
    tenter(reference, code === '0000-0000' ? '0000-0001' : '0000-0000', index)))
  assert.equal(reponses.filter(x=>x.etat === 'invalide').length,30)
  assert.equal(reponses.filter(x=>x.etat === 'limite').length,1)
})
