import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const historique = JSON.parse(await readFile(new URL('../../src/data/team.json', import.meta.url), 'utf8'))
const racine = process.env.FR_CANDIDAT_DIST ?? 'dist'
const photo = 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'
const enc = JSON.stringify

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' préserve les cartes historiques et se ferme sans repli en mode connecté', { timeout: 60000 }, async t => {
    const historiqueServeur = creerHoteDocumentaire({ racine, routes: () => new Response(null, { status: 404 }) })
    historiqueServeur.listen(0, '127.0.0.1')
    t.after(() => historiqueServeur.close())
    await once(historiqueServeur, 'listening')
    let service = 'operationnel'
    const connecte = creerHoteDocumentaire({ racine, cataloguePublic: true, routes(request) {
      const url = new URL(request.url)
      if (url.pathname === '/api/documents/equipe') {
        if (service !== 'operationnel') return new Response(null, { status: 503 })
        return Response.json({ membres: [{ id: 'm1', prenom: 'Profil synthétique', fonction: 'Fonction de test',
          citation: '', photo: '/api/documents/equipe/m1/photo/p1' }] })
      }
      return new Response(Buffer.from(photo, 'base64'), { headers: { 'content-type': 'image/webp' } })
    } })
    connecte.listen(0, '127.0.0.1')
    t.after(() => connecte.close())
    await once(connecte, 'listening')
    const { naviguer, evaluer, taille, capture } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    const url = hote => 'http://127.0.0.1:' + hote.address().port + '/TeamAnim'
    await naviguer(url(historiqueServeur))
    await page("document.querySelectorAll('.team-card').length === 8", 'Huit cartes historiques')
    for (const [largeur, hauteur] of [[1440, 900], [768, 1024], [390, 844], [320, 640]]) {
      await taille(largeur, hauteur)
      assert(await evaluer("document.querySelector('.team-grid').getBoundingClientRect().right <= innerWidth"))
      assert(await evaluer("[...document.querySelectorAll('.team-card img')].every(img => getComputedStyle(img).borderRadius === '50%' && getComputedStyle(img).objectFit === 'cover')"))
    }
    await page("[...document.querySelectorAll('.team-card img')].every(img => img.naturalWidth > 0)", 'Photographies historiques disponibles')
    assert.deepEqual(JSON.parse(await evaluer("JSON.stringify(Array.from(document.querySelectorAll('.team-card'), el=>({prenom:el.querySelector('h2').textContent,fonction:el.querySelector('.fonction').textContent,presentation:el.querySelector('.presentation')?.textContent ?? '',image:el.querySelector('img').getAttribute('src')})))")),
      historique.map(({ prenom, fonction, presentation, image }) => ({ prenom, fonction, presentation, image: '/assets/' + image })))
    await naviguer(url(connecte))
    await page("document.querySelector('.team-card h2')?.textContent === 'Profil synthétique'", 'Projection contrôlée')
    assert.equal(await evaluer("Boolean(document.querySelector('.team-card .presentation'))"), false)
    assert.equal(await evaluer("document.querySelector('.team-card img').getAttribute('src')"), '/api/documents/equipe/m1/photo/p1')
    await capture('equipe-publique-mobile')
    await taille(1440, 900)
    await capture('equipe-publique-ordinateur')
    service = 'indisponible'
    await naviguer(url(connecte) + '?indisponible')
    await page("document.querySelector('main [role=status]')?.textContent.includes('indisponible')", 'Échec de la projection')
    assert.equal(await evaluer("document.querySelectorAll('.team-card').length"), 0)
  })

  test(moteur + ' ouvre les outils contextuels et transmet une édition, une suppression et une restauration', { timeout: 65000 }, async t => {
    const [{ monterDocuments }, { password }, { lancerRecetteLocale }] = await Promise.all([
      import('../../server/documents/montage.js'), import('../auth/fixture-integration.mjs'), import('./lancer-recette-locale.mjs')
    ])
    let membre = { id: 'synthetique', prenom: 'Prénom synthétique', fonction: 'Animation', citation: '',
      photo: '/api/admin/equipe/synthetique/photo/p1', version: 1, visible: true, corbeilleLe: null, recuperable: false }
    const autre = { ...membre, id: 'autre', prenom: 'Autre fiche', fonction: 'Direction', visible: false }
    const expire = { ...autre, id: 'expire', prenom: 'Fiche échue', corbeilleLe: '2026-11-01T10:00:00.000Z' }
    const mutations = []
    const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', monter(options) {
      const documents = monterDocuments(options)
      return async request => {
        const { pathname } = new URL(request.url)
        if (pathname === membre.photo) return new Response(Buffer.from(photo, 'base64'), { headers: { 'content-type': 'image/webp' } })
        if (pathname !== '/api/admin/equipe') return documents(request)
        if (request.method === 'GET') return Response.json({ revision: 1, membres: [membre, autre, expire] })
        const contenu = await request.json()
        mutations.push({ contenu, idempotence: request.headers.get('idempotency-key') })
        if (contenu.action === 'modifier') membre = { ...membre, prenom: contenu.prenom, visible: contenu.visible }
        if (contenu.action === 'supprimer') membre = { ...membre, corbeilleLe: new Date().toISOString(), recuperable: true }
        if (contenu.action === 'restaurer') membre = { ...membre, corbeilleLe: null, recuperable: false,
          versionPrecedente: '2026-12-21T18:31:01.906Z', raccourciRecuperation: true }
        if (contenu.action === 'recuperer_version') membre = { ...membre, brouillon: true, abandonPossible: true, raccourciRecuperation: false }
        if (contenu.action === 'abandonner_brouillon') membre = { ...membre, brouillon: false, raccourciRecuperation: false }
        membre = { ...membre, version: membre.version + 1 }
        return Response.json({ id: membre.id, version: membre.version })
      }
    } })
    t.after(() => hote.close())
    const { naviguer, evaluer, taille, capture, touche, clic } = await ouvrir(t, moteur)
    const page = (expression, message) => attendre(evaluer, expression, message)
    const cliquer = (selecteur, libelle) => evaluer("[...document.querySelectorAll(" + enc(selecteur) + ")].find(b=>b.textContent.trim()===" + enc(libelle) + ").click()")
    await naviguer(origine)
    await page('Boolean(document.querySelector("main"))', 'Accueil local')
    const corps = enc({ username: 'test_compte', password })
    assert.equal(await evaluer("fetch('/api/auth/sign-in/username',{method:'POST',headers:{'content-type':'application/json'},body:" + enc(corps) + '}).then(r=>r.status)', true), 200)
    await naviguer(origine + '/administration')
    const nav = "document.querySelector('nav[aria-label=Administration]')"
    await page("Boolean(" + nav + ")", 'Administration')
    const equipe = await evaluer("Array.from(" + nav + ".querySelectorAll('button'),b=>b.textContent.trim()).find(s=>s.includes('Équipe salariée'))")
    assert.equal(equipe, 'Équipe salariée')
    await cliquer('nav[aria-label=Administration] button', equipe)
    const edit = "document.querySelector('[aria-label=\"Modifier Prénom synthétique\"]')"
    await page("Boolean(" + edit + ")", 'Gestion contextuelle')
    await taille(1440, 900)
    await capture('equipe-gestion-ordinateur')
    await cliquer('.equipe-commandes button', 'Ajouter un salarié')
    await page("Boolean(document.querySelector('#formulaire-equipe input[type=file][required]'))", 'Formulaire de création')
    await capture('equipe-ajout-ordinateur')
    await touche('Escape')
    await cliquer('.equipe-commandes button', 'Modifier l’ordre')
    await page("document.querySelectorAll('#ordre-equipe li').length===2", 'Ordre des fiches visibles et masquées')
    await evaluer("document.querySelector('#ordre-equipe [aria-label=\"Monter Autre fiche\"]').click()")
    assert(await evaluer("document.querySelector('#ordre-equipe li').textContent.includes('Autre fiche')"))
    await capture('equipe-ordre-ordinateur')
    await touche('Escape')
    await page("[...document.querySelectorAll('dialog[open] h2')].some(h=>h.textContent.includes('Abandonner'))", 'Confirmation d’abandon')
    await cliquer('dialog button', 'Abandonner les modifications')
    await evaluer(edit + '.focus();' + edit + '.click()')
    await page("Boolean(document.querySelector('#formulaire-equipe'))", 'Formulaire de modification')
    await capture('equipe-modale-ordinateur')
    await taille(390, 844)
    await capture('equipe-modale-mobile')
    await taille(320, 640)
    assert(await evaluer("document.querySelector('dialog').getBoundingClientRect().right <= innerWidth"))
    await taille(390, 844)
    assert(await evaluer("document.querySelector('dialog').getBoundingClientRect().right <= innerWidth"))
    await touche('Escape')
    await page("document.activeElement===" + edit, 'Focus rendu au bouton de modification')
    await evaluer(edit + '.click()')
    await evaluer("document.querySelector('#formulaire-equipe [name=prenom]').value='Prénom actualisé'; document.querySelector('#formulaire-equipe [name=visible]').checked=false")
    await cliquer('dialog button', 'Enregistrer')
    await page("Boolean(document.querySelector('[aria-label=\"Supprimer Prénom actualisé\"]'))", 'Modification enregistrée')
    await evaluer("document.querySelector('[aria-label=\"Supprimer Prénom actualisé\"]').click()")
    await page("Boolean(document.querySelector('dialog[open]'))", 'Confirmation commune')
    await capture('equipe-confirmation-mobile')
    await clic(3, 3)
    await page("!document.querySelector('dialog[open]')", 'Clic extérieur annule la suppression')
    assert.deepEqual(mutations.map(m => m.contenu.action), ['modifier'])
    await evaluer("document.querySelector('[aria-label=\"Supprimer Prénom actualisé\"]').click()")
    await cliquer('dialog button', 'Supprimer la fiche')
    await page("!document.querySelector('[aria-label=\"Supprimer Prénom actualisé\"]')", 'Mise à la corbeille')
    await taille(1440, 900)
    await cliquer('nav[aria-label=Administration] button', 'Corbeille')
    await page("Boolean(document.querySelector('.equipe-corbeille li'))", 'Fiche affichée dans la corbeille commune')
    assert(await evaluer("[...document.querySelectorAll('.equipe-corbeille li')].some(l=>l.textContent.includes('Fiche échue') && !l.querySelector('button'))"))
    await cliquer('.equipe-corbeille button', 'Restaurer')
    await cliquer('dialog button', 'Restaurer')
    await page("![...document.querySelectorAll('.equipe-corbeille li')].some(l=>l.textContent.includes('Prénom actualisé'))", 'Fiche restaurée retirée de la corbeille')
    assert.deepEqual(mutations.map(m => m.contenu.action), ['modifier', 'supprimer', 'restaurer'])
    assert.equal(mutations[0].contenu.visible, false)
    assert(mutations.every(m => /^[0-9a-f-]{36}$/.test(m.idempotence)))
    await cliquer('nav[aria-label=Administration] button', equipe)
    const raccourci = 'document.querySelector(".equipe-carte-actions [title=\\"Récupérer la version précédente\\"]")'
    await page('Boolean(' + raccourci + ')', 'Raccourci disponible')
    await evaluer(raccourci + '.click()')
    await cliquer('dialog button', 'Récupérer la version')
    await page('Boolean(document.querySelector(".equipe-publier-brouillon"))', 'Brouillon disponible')
    assert(await evaluer(`(() => {
      const publier = document.querySelector('.equipe-publier-brouillon')
      const carte = publier.closest('.team-card')
      const boutons = [...carte.querySelectorAll('.equipe-action-icone')]
      return publier.classList.contains('bouton-action') && publier.textContent.trim() === 'Publier le brouillon' &&
        carte.textContent.includes('Brouillon disponible') && boutons.length === 3 &&
        boutons.every(b => b.title && b.getAttribute('aria-label') && !b.textContent.trim() && b.clientWidth >= 40)
    })()`))
    await taille(320, 640)
    assert(await evaluer('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
    await evaluer(`document.querySelector('[title="Abandonner le brouillon"]').click()`)
    await cliquer('dialog button', 'Abandonner le brouillon')
    await page('!document.querySelector(".equipe-publier-brouillon")', 'Brouillon abandonné')
    assert(!await evaluer('Boolean(' + raccourci + ')'))
    await naviguer(origine + '/administration')
    await page('Boolean(' + nav + ')', 'Administration rechargée')
    await cliquer('nav[aria-label=Administration] button', equipe)
    await page('Boolean(document.querySelector(".equipe-carte-actions"))', 'Fiches rechargées')
    assert(!await evaluer('Boolean(' + raccourci + ')'))
  })
}
