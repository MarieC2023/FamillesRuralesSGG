import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { randomUUID, createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const api = '/api/admin/documents'
const config = configCandidat()
let uriTotp, dernierCode
const hacher = octets => createHash('sha256').update(Buffer.from(octets)).digest('hex')

function png(couleur) {
  function bloc(nom, donnees) {
    const corps = Buffer.concat([Buffer.from(nom), donnees])
    const prefixe = Buffer.alloc(4)
    prefixe.writeUInt32BE(donnees.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(corps))
    return Buffer.concat([prefixe, corps, crc])
  }
  const entete = Buffer.alloc(13)
  entete.writeUInt32BE(96, 0)
  entete.writeUInt32BE(64, 4)
  entete[8] = 8
  entete[9] = 2
  const pixels = Buffer.alloc(64 * (1 + 96 * 3))
  for (let ligne = 0; ligne < 64; ligne++) pixels.fill(Buffer.from(couleur), ligne * 289 + 1, (ligne + 1) * 289)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', entete),
    bloc('IDAT', deflateSync(pixels)), bloc('IEND', Buffer.alloc(0))])
}

function pdfDeuxPages() {
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << >> >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Resources << >> >>'
  ]
  let source = '%PDF-1.4\n'
  const positions = objets.map((objet, index) => {
    const position = source.length
    source += (index + 1) + ' 0 obj\n' + objet + '\nendobj\n'
    return String(position).padStart(10, '0') + ' 00000 n \n'
  })
  return Buffer.from(source + 'xref\n0 5\n0000000000 65535 f \n' + positions.join('') +
    'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + source.length + '\n%%EOF\n', 'ascii')
}

for (const [moteur, category, espace] of [
  ['chrome', 'restauration.menus', 'Menu de la semaine'],
  ['firefox', 'restauration.allergenes', 'Tableau des allergènes']
]) {
  test(moteur + ' conserve A après l’annulation et l’abandon de B sur PostgreSQL', { timeout: 165000 }, async t => {
    const qualifier = await ouvrirQualificationPdf()
    let instant
    const horloge = () => instant ?? new Date().toISOString()
    let serveur = await lancerCandidatPostgresLocal({ config, persistant: true, qualifier, horloge })
    t.after(() => serveur.fermer())
    const port = Number(new URL(serveur.origine).port)
    const navigateur = await ouvrir(t, moteur)
    const { naviguer, evaluer, capture } = navigateur
    const attendreDom = (expression, message) => attendre(evaluer, expression, message, 25000)
    const cliquer = (selecteur, libelle) => evaluer(`[...document.querySelectorAll(${JSON.stringify(selecteur)})]
      .find(bouton => bouton.textContent.trim() === ${JSON.stringify(libelle)}).click()`)
    const connexion = { username: 'fixture_direction', password }
    let cookie
    const appeler = async (path, method, corps, headers = {}) => {
      const rep = await fetch(serveur.origine + path, { method,
        headers: { origin: serveur.origine, cookie: cookie ?? '', ...headers,
          ...(corps && !Buffer.isBuffer(corps) && { 'content-type': 'application/json' }) },
        body: Buffer.isBuffer(corps) ? corps : corps && JSON.stringify(corps)
      })
      const session = rep.headers.getSetCookie()
      if (session.length) cookie = session.map(ligne => ligne.split(';', 1)[0]).join('; ')
      return rep
    }
    const ecrire = (chemin, method, corps, headers) =>
      appeler(chemin, method, corps, { 'idempotency-key': randomUUID(), ...headers })
    assert.equal((await appeler('/api/auth/sign-in/username', 'POST', connexion)).status, 200)
    const documentId = randomUUID()
    const titreA = 'Version A synthétique ' + moteur
    const fiche = api + '/' + documentId
    const etat = async () => (await serveur.releverCatalogue()).documents[documentId]
    const action = async (action, options = {}) => {
      const rep = await ecrire(api + '/actions', 'POST', { action, documentId, version: (await etat()).version, ...options })
      assert.equal(rep.status, 200, await rep.clone().text())
    }
    async function attacher(octets, nom) {
      const rep = await ecrire(fiche + '/fichier', 'POST', octets, {
        'x-document-version': String((await etat()).version), 'x-document-file-id': randomUUID(),
        'x-document-nom-original': encodeURIComponent(nom)
      })
      assert.equal(rep.status, 200, await rep.clone().text())
    }
    async function verifierVisuel(publication) {
      await naviguer(serveur.origine + '/RestaurantScolaire')
      const fuite = `[...document.querySelectorAll('main .planning-wrapper')]
        .find(e => e.querySelector('h3')?.textContent === ${JSON.stringify(espace)})?.querySelector('img')`
      const chemin = '/api/documents/' + documentId + '/fichiers/' + publication.dossier.pages[0].apercu
      await attendreDom(`Boolean((${fuite})?.naturalWidth && (${fuite}).getAttribute('src') === ${JSON.stringify(chemin)})`,
        `Le navigateur doit montrer le fichier ${publication.fileId} sous ${espace}.`)
      const rep = await appeler(chemin)
      assert.equal(rep.status, 200)
      assert.equal(rep.headers.get('content-type'), 'image/webp')
      const empreinte = (await serveur.releverCatalogue()).files[publication.fileId].sha256
      assert.equal(hacher(await rep.arrayBuffer()), empreinte)
      return chemin
    }
    const menu = '.gestion-actions-document-menu'
    async function ouvrirMenu() {
      await attendreDom(`Boolean(document.querySelector('${menu} summary:not([aria-disabled])'))`, 'Menu disponible')
      await evaluer(`document.querySelector('${menu} summary').click()`)
      await attendreDom(`Boolean(document.querySelector('${menu}[open]'))`, 'Menu ouvert')
    }
    async function seConnecterDansLeNavigateur() {
      await naviguer(serveur.origine)
      await attendreDom('Boolean(document.querySelector("main"))', 'Bienvenue')
      assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{method:'POST',
        headers:{'content-type':'application/json'},body:${JSON.stringify(JSON.stringify(connexion))}
      }).then(r=>r.status)`, true), 200)
    }

    assert.equal((await ecrire(api, 'POST', { documentId, title: titreA, slot: null, category })).status, 201)
    await attacher(png([24, 132, 81]), 'Original A.png')
    await action('publier')
    const A = (await etat()).current
    const cheminA = await verifierVisuel(A)
    assert.equal((await ecrire(fiche, 'PATCH', { title: 'Version B synthétique ' + moteur, version: (await etat()).version })).status, 200)
    await attacher(pdfDeuxPages(), 'Original B.pdf')
    assert.equal((await etat()).draft.dossier.pages.length, 2)
    const startAt = new Date(Date.now() + 2 * 3600000).toISOString()
    const endAt = new Date(Date.parse(startAt) + 3600000).toISOString()
    await action('publier', { startAt, endAt })
    const B = (await etat()).next
    assert.notEqual(A.fileId, B.fileId)
    await verifierVisuel(A)
    await seConnecterDansLeNavigateur()
    await naviguer(serveur.origine + '/administration')
    const titreProgramme = 'Version B synthétique ' + moteur
    const ligne = `[...document.querySelectorAll('.gestion-ligne')].find(e=>e.querySelector('strong')?.textContent === ${JSON.stringify(titreProgramme)})`
    await attendreDom(`Boolean(${ligne})`, 'Publication à annuler dans le tableau de bord')
    await evaluer(ligne + '.click()')
    await attendreDom('Boolean(document.querySelector(".gestion-modale[open]"))', 'Éditeur ouvert')
    const confirmation = 'dialog.gestion-confirmation[open] button'
    await ouvrirMenu()
    await cliquer(menu + ' button', 'Annuler la programmation')
    await cliquer(confirmation, 'Confirmer')
    await attendreDom('[...document.querySelectorAll(".atelier-documents [role=status],.atelier-documents [role=alert]")].some(' +
      'e=>/enregistrée|annulée|refusée|à vérifier/.test(e.textContent))', 'Résultat de l’annulation')
    assert.equal(await evaluer('document.querySelector(".atelier-documents [role=alert]")?.textContent ?? ""'), '')
    assert.deepEqual((await etat()).current, A, 'A est identique après annulation')
    assert.equal((await etat()).next, null)
    await capture('annulation-programmation')
    await verifierVisuel(A)

    await serveur.fermer()
    serveur = await lancerCandidatPostgresLocal({ config, persistant: true, qualifier, horloge, port })
    await verifierVisuel(A)
    await naviguer(serveur.origine + '/administration')
    const ligneA = `[...document.querySelectorAll('.gestion-ligne')].find(e=>e.querySelector('strong')?.textContent === ${JSON.stringify(titreA)})`
    await attendreDom(`Boolean(${ligneA})`, 'Version A retrouvée après redémarrage')
    await evaluer(ligneA + '.click()')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur depuis la publication en ligne')
    await ouvrirMenu()
    const actionB = await evaluer(`[...document.querySelectorAll('${menu} button')].find(e=>e.textContent === 'Abandonner le brouillon')?.textContent ?? 'Placer en corbeille'`)
    await cliquer(menu + ' button', actionB)
    await cliquer(confirmation, 'Confirmer')
    await attendreDom('document.querySelector(".atelier-documents [role=status]")?.textContent.includes("enregistrée") || ' +
      'document.querySelector(".atelier-documents [role=status]")?.textContent.includes("abandonné")', 'Sortie du brouillon')
    const apres = await etat()
    const fichierA = await appeler(cheminA)
    assert.equal(fichierA.status, 200, 'Après annulation puis sortie du brouillon, le fichier A doit rester public')
    assert.equal(hacher(await fichierA.arrayBuffer()), (await serveur.releverCatalogue()).files[A.fileId].sha256)
    assert.deepEqual(apres.current, A)
    assert.equal(apres.trash, null)
    assert.equal(apres.draft, null)
    const attendu = moteur === 'chrome' ? 'Modifier le menu' : 'Modifier le tableau des allergènes'
    assert.equal(await evaluer('document.querySelector(".gestion-modale[open] h2").textContent'), attendu)
    assert(await evaluer(`!document.querySelector('.atelier-documents').innerText.includes('Pages et annexes') &&
      document.querySelector('.atelier-documents').innerText.includes('Original A.png')`))
    await verifierVisuel(A)

    // Une ancienne publication et une mise en corbeille doivent rester deux entrées distinctes.
    assert.equal((await ecrire(fiche, 'PATCH', { title: titreA, version: apres.version })).status, 200)
    await action('publier')
    assert.equal((await ecrire(fiche, 'PATCH', { title: 'Version B reprogrammée ' + moteur, version: (await etat()).version })).status, 200)
    await attacher(pdfDeuxPages(), 'Original B.pdf')
    await action('publier', { startAt, endAt })
    const prochain = (await etat()).next
    const corbeilleAvecProgramme = await ecrire(api + '/actions', 'POST',
      { action: 'mettre_corbeille', documentId, version: (await etat()).version })
    assert.equal(corbeilleAvecProgramme.status, 409)
    const abandonProgramme = await ecrire(api + '/actions', 'POST',
      { action: 'abandonner_brouillon', documentId, version: (await etat()).version })
    assert.equal(abandonProgramme.status, 409, 'La commande de brouillon ne peut pas cibler une version programmée')
    await action('retirer', { debutPublication: (await etat()).current.startAt })
    assert.deepEqual((await etat()).next, prochain)
    assert.equal((await appeler(cheminA)).status, 404)
    assert((await etat()).anciennesVersions.some(version => version.corbeille && version.contenu.title === titreA))
    instant = startAt
    const cheminB = await verifierVisuel(prochain)
    assert.equal((await ecrire(fiche, 'PATCH', { title: 'Brouillon à conserver', version: (await etat()).version })).status, 200)
    const projection = await (await appeler(fiche)).json()
    assert(!Object.hasOwn(projection, 'anciennesVersions'))
    assert.equal(projection.versionPrecedente.title, A.title)
    const archive = projection.versionPrecedente.id
    assert.equal((await appeler(api + '/maintenance/archives')).status, 403)
    assert.equal((await appeler(fiche + '/versions')).status, 403)
    assert.equal((await appeler(fiche + '/previsualisation?version=' + projection.version + '&vue=archive&archive=' + archive + '&fichier=1')).status, 403)
    const recuperer = { action: 'recuperer_version', documentId, version: projection.version, versionSource: archive }
    const sansAccord = await ecrire(api + '/actions', 'POST', recuperer)
    assert.equal(sansAccord.status, 409)
    assert.equal((await sansAccord.json()).erreur, 'BROUILLON_A_CONFIRMER')
    const mauvaisChoix = await ecrire(api + '/actions', 'POST', { ...recuperer, versionSource: 'd'.repeat(64), remplacerBrouillon: true })
    assert.equal(mauvaisChoix.status, 404)
    await naviguer(serveur.origine + '/administration')
    const ligneB = `[...document.querySelectorAll('.gestion-ligne')].find(e=>e.querySelector('strong')?.textContent ===
      ${JSON.stringify(prochain.title)})`
    await attendreDom(`Boolean(${ligneB})`, 'Version B dans le tableau de bord')
    await evaluer(ligneB + '.click()')
    await ouvrirMenu()
    assert(await evaluer(`![...document.querySelectorAll('${menu} button')].some(b=>b.textContent.includes('corbeille'))`))
    await cliquer(menu + ' button', 'Récupérer la version précédente')
    await cliquer(confirmation, 'Annuler')
    assert.equal((await etat()).draft.title, 'Brouillon à conserver')
    await ouvrirMenu()
    await cliquer(menu + ' button', 'Récupérer la version précédente')
    await cliquer(confirmation, 'Confirmer')
    await attendreDom('Boolean(document.querySelector(".atelier-documents-apercu img")?.naturalWidth)', 'A récupéré sous forme de brouillon')
    const apresRecuperation = await etat()
    assert.equal(apresRecuperation.draft.title, A.title)
    assert.deepEqual(apresRecuperation.draft.dossier, A.dossier)
    assert.deepEqual(apresRecuperation.current, prochain)
    assert.equal(apresRecuperation.next, null)
    await capture('recuperation-version-precedente')
    await verifierVisuel(prochain)
    instant = endAt
    assert.equal((await appeler(cheminB)).status, 404, 'B expire à la borne prévue')
    const alertes = await (await appeler('/api/admin/notifications')).json()
    for (const [type, date] of [['programmation'], ['publication', startAt], ['expiration', endAt]]) {
      assert(alertes.some(alerte=>alerte.type === type && alerte.documentId === documentId && (!date || alerte.at === date)),
        'Événement ' + type)
    }
    const expiration = alertes.find(alerte => alerte.type === 'expiration' && alerte.documentId === documentId)
    assert.equal(expiration.lue, false)
    await naviguer(serveur.origine + '/administration')
    await attendreDom('Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord avec alertes')
    await navigateur.taille(390, 844)
    await evaluer('document.querySelector("#bouton-gestion-notifications").click()')
    await attendreDom('Boolean(document.querySelector(".gestion-notifications-apercu button"))', 'Liste compacte')
    assert(await evaluer('document.querySelectorAll(".gestion-notifications-apercu button").length <= 5 && ' +
      'document.querySelector(".gestion-panneau-notifications").getBoundingClientRect().bottom <= innerHeight'))
    await capture('cloche-compacte')
    await evaluer(`[...document.querySelectorAll('.gestion-panneau-notifications button')]
      .find(b=>b.textContent.startsWith('Voir toutes les notifications')).click()`)
    await attendreDom('Boolean(document.querySelector(".gestion-modale[open] .gestion-notification"))', 'Liste complète des notifications')
    await capture('notifications-completes')
    assert(await evaluer("document.querySelector('.gestion-modale[open] h2')?.textContent === 'Notifications'"))
    await navigateur.touche('Escape')
    await attendreDom('!document.querySelector(".gestion-modale[open]")', 'Fermer ne marque rien comme lu')
    assert.equal((await (await appeler('/api/admin/notifications')).json()).find(alerte => alerte.id === expiration.id).lue, false)
    await evaluer(`[...document.querySelectorAll('.gestion-panneau-notifications button')]
      .find(b=>b.textContent.startsWith('Voir toutes les notifications')).click()`)
    await attendreDom('Boolean(document.querySelector(".gestion-modale[open] .gestion-notification"))', 'Notifications encore non lues')
    const ligneAlerte = `[...document.querySelectorAll('.gestion-modale[open] .gestion-notification')]
      .find(b=>b.querySelector('strong').textContent === 'Publication expirée' &&
        b.textContent.includes(${JSON.stringify('Version B reprogrammée ' + moteur)}))`
    await attendreDom(`Boolean(${ligneAlerte})`, 'Notification d’expiration propre au document')
    await evaluer(ligneAlerte + '.click()')
    await attendreDom('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'La notification ouvre le document')
    const relues = await (await appeler('/api/admin/notifications')).json()
    assert.equal(relues.find(alerte => alerte.id === expiration.id).lue, true)
    assert.equal(relues.filter(alerte=>alerte.type === 'publication' && alerte.at === startAt && alerte.documentId === documentId).length, 1)

    await evaluer('document.querySelector("#bouton-gestion-notifications").click()')
    await attendreDom('Boolean(document.querySelector(".gestion-notifications-apercu button"))', 'Les autres notifications restent visibles')
    await cliquer('.gestion-panneau-notifications button', 'Tout marquer comme lu')
    await attendreDom("document.querySelector('.gestion-panneau-notifications [role=status]')?.textContent.includes('Vous êtes à jour !') && !document.querySelector('#bouton-gestion-notifications span')", 'Panneau vidé et compteur nul')
    assert((await (await appeler('/api/admin/notifications')).json()).every(alerte => alerte.lue))
    await naviguer(serveur.origine + '/administration')
    await attendreDom('Boolean(document.querySelector(".gestion-compteurs"))', 'Actualisation du tableau de bord')
    await evaluer('document.querySelector("#bouton-gestion-notifications").click()')
    await attendreDom("document.querySelector('.gestion-panneau-notifications [role=status]')?.textContent.includes('Vous êtes à jour !')", 'Lecture persistante après actualisation')

    const navigateurAdmin = async (route, corps) => JSON.parse(await evaluer(`fetch(${JSON.stringify('/api/auth/' + route)}, {
      method:'POST', headers:{'content-type':'application/json'}, body:${JSON.stringify(JSON.stringify(corps))}
    }).then(async r=>JSON.stringify({ statut:r.status, resultat:await r.json() }))`, true))
    assert.equal((await navigateurAdmin('sign-out', {})).statut, 200)
    const connexionAdmin = await navigateurAdmin('sign-in/username', { username: 'fixture_admin_plus', password })
    if (connexionAdmin.resultat.etape === 'enrollement') {
      const enrôlement = await navigateurAdmin('two-factor/enable', { password })
      assert.equal(enrôlement.statut, 200)
      uriTotp = enrôlement.resultat.totpURI
    } else assert.equal(connexionAdmin.resultat.etape, 'totp')
    assert(uriTotp)
    let code = codeFictif(uriTotp)
    while (code === dernierCode) {
      await pause(500)
      code = codeFictif(uriTotp)
    }
    dernierCode = code
    assert.equal((await navigateurAdmin('two-factor/verify-totp', { code })).statut, 200)
    const alertesAdminPlus = JSON.parse(await evaluer("fetch('/api/admin/notifications').then(async r=>JSON.stringify(await r.json()))", true))
    assert.equal(alertesAdminPlus.find(alerte => alerte.id === expiration.id)?.lue, false)
    await navigateur.taille(1440, 900)
    await naviguer(serveur.origine + '/administration')
    await attendreDom('[...document.querySelectorAll("#gestion-lateral nav button")].some(b=>b.textContent.trim()==="Maintenance")', 'Maintenance Admin+')
    await cliquer('#gestion-lateral nav button', 'Maintenance')
    await attendreDom('[...document.querySelectorAll(".gestion-maintenance button")].some(b=>b.textContent==="Consulter les archives")', 'Accès technique aux archives')
    await cliquer('.gestion-maintenance button', 'Consulter les archives')
    await attendreDom(`Boolean(document.querySelector('.gestion-modale[open] .gestion-liste'))`, 'Archives listées')
    await evaluer('document.querySelector(".gestion-modale[open] details").open = true')
    await capture('archives-maintenance')
    const archiveA = `[...document.querySelectorAll('.gestion-modale[open] .gestion-liste li')].find(li=>
      li.textContent.includes(${JSON.stringify(titreA)}) && li.textContent.includes(${JSON.stringify(moteur === 'chrome' ? 'Menus' : 'Allergènes')}))`
    await evaluer(archiveA + '.querySelector("button").click()')
    await attendreDom('Boolean(document.querySelector(".gestion-modale[open] a[download]"))', 'Original d’archive disponible')
    const original = JSON.parse(await evaluer(`fetch(document.querySelector('.gestion-modale[open] a[download]').href)
      .then(async r=>JSON.stringify({statut:r.status,type:r.headers.get('content-type'),taille:(await r.arrayBuffer()).byteLength}))`, true))
    assert.deepEqual(original, { statut: 200, type: 'image/png', taille: png([24, 132, 81]).length })
    await capture('consultation-archive')
  })
}
