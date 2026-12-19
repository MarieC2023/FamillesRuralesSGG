import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { ouvrir, attendre } from './navigateur-local.mjs'
import { lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

const auth = '/api/auth'
const comptes = '/api/admin/comptes'

function appels(origine) {
  const cookies = new Map()
  return async (chemin, corps, methode = corps ? 'POST' : 'GET') => {
    const reponse = await fetch(origine + chemin, {
      method: methode,
      headers: { origin: origine, cookie: [...cookies.values()].join('; '), 'content-type': 'application/json' },
      body: corps ? JSON.stringify(corps) : undefined
    })
    for (const entete of reponse.headers.getSetCookie()) {
      const paire = entete.split(';', 1)[0]
      const index = paire.indexOf('=')
      if (index + 1 === paire.length) cookies.delete(paire.slice(0, index))
      else cookies.set(paire.slice(0, index), paire)
    }
    return { statut: reponse.status, corps: await reponse.json() }
  }
}

function interfaceComptes(evaluer) {
  const attendrePage = (expression, libelle) => attendre(evaluer, expression, libelle)
  const dialogue = 'document.querySelector("dialog[open]")'
  function cliquer(texte, conteneur = 'document') {
    const element = `[...${conteneur}.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(texte)})`
    return attendrePage(`Boolean(${element})`, texte).then(() => evaluer(element + '.click()'))
  }
  async function ligne(identifiant) {
    const expression = `[...document.querySelectorAll('tbody tr')].find(ligne => ligne.querySelector('small')?.textContent === ${JSON.stringify(identifiant)})`
    await attendrePage(`Boolean(${expression})`, 'Compte visible')
    return expression
  }
  async function soumettre(texte) {
    assert(await evaluer(`!${dialogue}.querySelector('input[type=password], input[autocomplete=one-time-code]')`))
    await cliquer(texte, dialogue)
    await attendrePage(`!${dialogue}`, 'Confirmation simple terminée')
  }
  async function recevoir() {
    await attendrePage('Boolean(document.querySelector("#lien-invitation"))', 'Remise de la nouvelle activation')
    const code = await evaluer('document.querySelector(".fr-admin-revelation code").textContent')
    const reference = await evaluer('new URL(document.querySelector("#lien-invitation").value).hash.slice(1)')
    assert(/^[0-9]{4}-[0-9]{4}$/.test(code), 'Format du code d’activation')
    assert(/^[a-f0-9-]{36}$/.test(reference), 'Référence de l’activation')
    await cliquer('Masquer l’invitation')
    return { code, reference }
  }
  async function inviter(identifiant, role) {
    await cliquer('Inviter un utilisateur')
    await attendrePage('Boolean(document.getElementById("nom-compte"))', 'Formulaire d’invitation')
    await evaluer(`document.getElementById("nom-compte").value = ${JSON.stringify('Compte ' + identifiant)};
      document.getElementById("identifiant-compte").value = ${JSON.stringify(identifiant)};
      document.getElementById("role-compte").value = ${JSON.stringify(role)};`)
    await soumettre('Créer l’invitation')
    return recevoir()
  }
  async function action(identifiant, bouton, confirmation = bouton) {
    await cliquer(bouton, await ligne(identifiant))
    await soumettre(confirmation)
  }
  return { cliquer, ligne, dialogue, soumettre, recevoir, inviter, action, attendrePage }
}

test('Chrome et Firefox gèrent les comptes ordinaires avec une preuve ancienne dans PostgreSQL jetable', { timeout: 240000 }, async t => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port !== 59002, 'PostgreSQL jetable requis')
  const serveur = await lancerCandidatPostgresLocal({ persistant: true })
  t.after(() => serveur.fermer())
  const audit = ouvrirPoolPostgresLocal('postgres')
  t.after(() => audit.end())
  const { origine } = serveur
  let uriTotp
  let dernierCode
  let directionPrecedente = 'fixture_direction'
  for (const moteur of ['chrome', 'firefox']) await t.test(moteur, { timeout: 110000 }, async sousTest => {
    await audit.query('DELETE FROM app_auth.compteur_connexion')
    const { naviguer, evaluer, capture } = await ouvrir(sousTest, moteur)
    const ui = interfaceComptes(evaluer)
    await naviguer(origine)
    await ui.attendrePage('location.origin === ' + JSON.stringify(origine) + ' && Boolean(document.querySelector("main"))', 'Accueil local')
    const navigateur = async (chemin, corps, methode = corps ? 'POST' : 'GET') => JSON.parse(await evaluer(
      `fetch(${JSON.stringify(chemin)}, { method:${JSON.stringify(methode)}, headers:{'content-type':'application/json'},
        ${corps ? 'body:' + JSON.stringify(JSON.stringify(corps)) : ''}
      }).then(async r=>JSON.stringify({ statut:r.status, corps:await r.json() }))`, true))
    const depart = await navigateur(auth + '/sign-in/username', { username:'fixture_admin_plus', password })
    if (depart.corps.etape === 'enrollement') {
      assert.equal(depart.statut, 200)
      const reponse = await navigateur(auth + '/two-factor/enable', { password })
      assert.equal(reponse.statut, 200)
      uriTotp = reponse.corps.totpURI
    } else {
      assert.equal(depart.statut, 202)
      assert.equal(depart.corps.etape, 'totp')
    }
    assert(uriTotp)
    let code = codeFictif(uriTotp)
    while (code === dernierCode) {
      await pause(500)
      code = codeFictif(uriTotp)
    }
    dernierCode = code
    assert.equal((await navigateur(auth + '/two-factor/verify-totp', { code })).statut, 200)
    const { corps: { session } } = await navigateur(auth + '/get-session')
    assert.equal(session.role, 'SUPER_ADMIN')
    await audit.query(`UPDATE app_auth.session SET "createdAt" = clock_timestamp() - interval '20 minutes'
      WHERE "userId" = $1`, [session.utilisateur])
    await audit.query(`UPDATE app_auth.preuve_session p SET totp_verifie_le = clock_timestamp() - interval '19 minutes'
      FROM app_auth.session s WHERE p.session_id = s.id AND s."userId" = $1`, [session.utilisateur])
    await naviguer(origine + '/administration')
    await ui.cliquer('Utilisateurs')
    await ui.action(directionPrecedente, 'Changer le profil', 'Enregistrer')
    await ui.attendrePage((await ui.ligne(directionPrecedente)) + '.textContent.includes("Responsable restauration")', 'Direction précédente rétrogradée')

    const direction = 'direction_' + moteur
    const manager = 'restauration_' + moteur
    const titulaireDirection = appels(origine)
    const titulaireManager = appels(origine)
    const activer = (client, invitation, nouveau) => client(auth + '/invitation/activer', { ...invitation, password:nouveau })
    const invitationDirection = await ui.inviter(direction, 'ADMIN')
    assert.equal((await activer(titulaireDirection, invitationDirection, password)).statut, 200)
    const invitationManager = await ui.inviter(manager, 'MANAGER')
    await ui.action(manager, 'Renouveler l’invitation', 'Réémettre le code d’activation')
    const nouvelleInvitation = await ui.recevoir()
    assert(nouvelleInvitation.reference !== invitationManager.reference, 'La réémission change la référence')
    assert.equal((await activer(titulaireManager, nouvelleInvitation, password)).statut, 200)
    assert.equal((await titulaireDirection(auth + '/sign-in/username', { username:direction, password })).corps.etape, 'connecte')
    assert.equal((await titulaireManager(auth + '/sign-in/username', { username:manager, password })).corps.etape, 'connecte')
    assert.equal((await titulaireManager(comptes)).statut, 403)

    const listeDirection = await titulaireDirection(comptes)
    assert.equal(listeDirection.statut, 200)
    assert(!listeDirection.corps.comptes.some(compte => compte.role !== 'MANAGER'))
    const idManager = listeDirection.corps.comptes.find(compte => compte.identifiant === manager).id
    assert.equal((await titulaireDirection(comptes + '/' + idManager, { role:'ADMIN' }, 'PATCH')).statut, 403)
    assert.equal((await navigateur(comptes, { nom:'Refus', identifiant:'refus_super', role:'SUPER_ADMIN' })).statut, 400)
    assert.equal((await navigateur(comptes + '/' + session.utilisateur, { etat:'desactive' }, 'PATCH')).statut, 403)
    await ui.cliquer('Modifier le nom', await ui.ligne(direction))
    await ui.attendrePage('Boolean(document.getElementById("modifier-nom-compte"))', 'Modification du nom')
    await evaluer('document.getElementById("modifier-nom-compte").value = "Direction renommée"')
    await ui.soumettre('Enregistrer')
    assert((await evaluer((await ui.ligne(direction)) + '.textContent')).includes('Direction renommée'))
    assert.equal((await titulaireDirection(auth + '/get-session')).corps.session.nom, 'Direction renommée')

    const remplace = password + ' renouvelé'
    for (const [identifiant, client] of [[direction, titulaireDirection], [manager, titulaireManager]]) {
      await ui.cliquer('Réinitialiser les accès', await ui.ligne(identifiant))
      if (identifiant === direction) {
        assert((await evaluer(ui.dialogue + '.textContent')).includes('48 heures'))
        await capture('confirmation-reset-direction')
      }
      await ui.soumettre('Réinitialiser les accès')
      const invitation = await ui.recevoir()
      assert.equal((await client(auth + '/get-session')).corps.session, null)
      assert.equal((await client(auth + '/sign-in/username', { username:identifiant, password })).statut, 401)
      assert.equal((await activer(client, invitation, remplace)).statut, 200)
      assert.equal((await client(auth + '/sign-in/username', { username:identifiant, password:remplace })).statut, 200)
    }

    await naviguer(origine + '/administration')
    await ui.cliquer('Utilisateurs')
    await ui.action(manager, 'Désactiver', 'Désactiver le compte')
    assert.equal((await titulaireManager(auth + '/get-session')).corps.session, null)
    await ui.action(manager, 'Réactiver', 'Réactiver le compte')
    const reactivation = await ui.recevoir()
    assert.equal((await titulaireManager(auth + '/sign-in/username', { username:manager, password:remplace })).statut, 401)
    const motReactivation = password + ' réactivation'
    assert.equal((await activer(titulaireManager, reactivation, motReactivation)).statut, 200)
    assert.equal((await titulaireManager(auth + '/sign-in/username', { username:manager, password:motReactivation })).statut, 200)

    await audit.query(`UPDATE app_auth.session SET "expiresAt" = clock_timestamp() - interval '1 minute'
      WHERE "userId" = $1`, [session.utilisateur])
    assert.equal((await navigateur(comptes, { nom:'Refus', identifiant:'refus_expiration', role:'MANAGER' })).statut, 403)
    directionPrecedente = direction
  })
})
