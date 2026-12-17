import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const api = '/api/admin/documents'
const webp = await readFile(new URL('../../src/assets/menu/menu.webp', import.meta.url))
const config = configCandidat()

for (const [moteur, categorie] of [['chrome', 'restauration.menus'], ['firefox', 'restauration.allergenes']]) {
  test(moteur + ' ordonne quatre publications et retire la version sélectionnée vers la corbeille', { timeout: 90000 }, async t => {
    let instant = Date.parse('2026-12-17T12:00:00Z')
    const horloge = () => new Date(instant).toISOString()
    const qualifier = Object.assign(async octets => ({ type: 'image/webp', nombrePages: null,
      sha256: createHash('sha256').update(octets).digest('hex'), derives: [{ numero: 1, octets }] }),
    { profilRendu: 'a'.repeat(64) })
    let serveur = await lancerCandidatPostgresLocal({ config, persistant: true, horloge, qualifier })
    t.after(() => serveur.fermer())
    const { origine } = serveur
    const navigateur = await ouvrir(t, moteur)
    const { naviguer, evaluer, capture, touche } = navigateur
    const connexion = JSON.stringify({ username: 'fixture_direction', password })
    const session = await fetch(origine + '/api/auth/sign-in/username', { method: 'POST',
      headers: { origin: origine, 'content-type': 'application/json' }, body: connexion })
    assert.equal(session.status, 200)
    const cookie = session.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
    async function requete(chemin, method = 'GET', body, autres = {}) {
      return fetch(origine + chemin, {
        method, headers: { origin: origine, cookie, 'idempotency-key': randomUUID(),
          ...(Buffer.isBuffer(body) ? {} : { 'content-type': 'application/json' }), ...autres },
        body: Buffer.isBuffer(body) ? body : JSON.stringify(body)
      })
    }
    const prefixe = 'Fin recette ' + moteur + ' '
    const ids = []
    for (let numero = 1; numero <= 4; numero++) {
      instant += 1000
      const documentId = randomUUID()
      ids.push(documentId)
      assert.equal((await requete(api, 'POST', { documentId, category: categorie, slot: null, title: prefixe + numero })).status, 201)
      const depot = await requete(api + '/' + documentId + '/fichier', 'POST', webp, {
        'x-document-version': '1', 'x-document-file-id': randomUUID(), 'x-document-nom-original': 'fixture.webp'
      })
      assert.equal(depot.status, 200, await depot.clone().text())
      const { version } = await depot.json()
      const publication = await requete(api + '/actions', 'POST', { action: 'publier', documentId, version })
      assert.equal(publication.status, 200, await publication.clone().text())
    }
    async function ordrePublic() {
      const liste = await (await fetch(origine + '/api/documents?categorie=' + categorie)).json()
      return liste.filter(doc => ids.includes(doc.id)).map(doc => doc.id)
    }
    assert.deepEqual(await ordrePublic(), ids)
    await naviguer(origine)
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{method:'POST',
      headers:{'content-type':'application/json'},body:${JSON.stringify(connexion)}}).then(r=>r.status)`, true), 200)
    await naviguer(origine + '/administration')
    const attendreDom = (condition, message) => attendre(evaluer, condition, message, 15000)
    await attendreDom('[...document.querySelectorAll("nav button")].some(b=>b.textContent.trim()==="Restauration scolaire")',
      'Navigation restauration')
    await evaluer('[...document.querySelectorAll("nav button")].find(b=>b.textContent.trim()==="Restauration scolaire").click()')
    const carte = `[...document.querySelectorAll('.gestion-espace-document')].find(e=>e.textContent.includes(${JSON.stringify(prefixe + 1)}))`
    await attendreDom(`Boolean(${carte})`, 'Carte des quatre publications')
    assert.equal(await evaluer(`${carte}.querySelectorAll('button.gestion-ligne[aria-label]').length`), 4)
    await evaluer(`${carte}.querySelector('button[aria-label="Modifier l’ordre des documents"]').click()`)
    const modale = 'document.querySelector("dialog.gestion-modale[open]")'
    await attendreDom(`${modale}?.textContent.includes('Modifier l’ordre des documents')`, 'Modale commune de classement')
    assert.equal(await evaluer(`${modale}.querySelector('ol li:first-child button').disabled`), true)
    await evaluer(`${modale}.querySelector('ol li:nth-child(2) button').click()`)
    await capture('fin-recette-ordre')
    await evaluer(`[...${modale}.querySelectorAll('button')].find(b=>b.textContent==='Enregistrer l’ordre').click()`)
    await attendreDom(`!${modale}`, 'Enregistrement du classement')
    assert.deepEqual(await ordrePublic(), [ids[1], ids[0], ids[2], ids[3]])
    await serveur.fermer()
    serveur = await lancerCandidatPostgresLocal({ config, persistant: true, horloge, qualifier, port: Number(new URL(origine).port) })
    assert.deepEqual(await ordrePublic(), [ids[1], ids[0], ids[2], ids[3]])
    await naviguer(origine + '/administration')
    await attendreDom('[...document.querySelectorAll("nav button")].some(b=>b.textContent.trim()==="Restauration scolaire")',
      'Navigation après reprise')
    await evaluer('[...document.querySelectorAll("nav button")].find(b=>b.textContent.trim()==="Restauration scolaire").click()')
    await attendreDom(`Boolean(${carte})`, 'Classement après reprise')
    await evaluer(`[...${carte}.querySelectorAll('.gestion-ligne')].find(b=>b.textContent.includes(${JSON.stringify(prefixe + 2)})).click()`)
    await attendreDom(`Boolean(${modale}?.querySelector('#document-titre:not(:disabled)') &&
      ${modale}?.querySelector('summary:not([aria-disabled="true"])'))`, 'Éditeur du deuxième fichier prêt')
    await evaluer(`window.confirm = () => true; window.resultatRetrait = null;
      const requeteInitiale = window.fetch;
      window.fetch = async (...argumentsRequete) => {
        const reponse = await requeteInitiale(...argumentsRequete);
        if (String(argumentsRequete[0]).endsWith('/documents/actions')) {
          window.resultatRetrait = { statut: reponse.status, resultat: await reponse.clone().json() };
        }
        return reponse;
      };
      ${modale}.querySelector('summary').click()`)
    await evaluer(`[...${modale}.querySelectorAll('button')].find(b=>b.textContent==='Retirer le document du site').click()`)
    await attendreDom('Boolean(window.resultatRetrait)', 'Réponse de la commande de retrait')
    const resultatRetrait = JSON.parse(await evaluer('JSON.stringify(window.resultatRetrait)'))
    assert.equal(resultatRetrait.statut, 200, JSON.stringify(resultatRetrait.resultat))
    await attendreDom(`${modale}?.textContent.includes('placé en corbeille')`, 'Retrait enregistré')
    assert.equal((await fetch(origine + '/api/documents/' + ids[1])).status, 404)
    const restant = await fetch(origine + '/api/documents/' + ids[0])
    assert.equal(restant.status, 200)
    assert.deepEqual(Buffer.from(await restant.arrayBuffer()), webp)
    assert.deepEqual(await ordrePublic(), [ids[0], ids[2], ids[3]])
    const corbeille = await (await requete(api)).json()
    const version = corbeille.find(doc => doc.id === ids[1] && doc.versionCorbeille)
    assert.equal(version.recuperable, true)
    assert.equal(Date.parse(version.recuperableJusqua) - Date.parse(version.trashedAt), 7 * 864e5)
    await naviguer(origine + '/RestaurantScolaire')
    await attendreDom('Boolean(document.querySelector(".planning-miniature-container"))', 'Visuel public')
    await evaluer('document.querySelector(".planning-miniature-container").click()')
    await attendreDom('Boolean(document.querySelector(".planning-agrandissement[open] img")?.naturalWidth)', 'Image agrandie')
    assert.equal(await evaluer('[...document.querySelectorAll(".planning-agrandissement[open] button")].some(b=>b.textContent.trim()==="Zoom")'), false)
    await capture('fin-recette-agrandissement')
    await touche('Escape')
    await attendreDom('!document.querySelector(".planning-agrandissement[open]") && document.activeElement.matches(".planning-miniature-container")',
      'Fermeture par Échap et retour du focus')
  })
}
