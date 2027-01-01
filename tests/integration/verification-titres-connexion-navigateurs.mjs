import assert from 'node:assert/strict'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const navigation = [
  '/', '/TeamAnim', '/AccueilDeLoisirs', '/Periscolaire',
  '/RestaurantScolaire', '/Benevoles', '/Contact', '/administration'
]

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' publie le titre partagé et ouvre la connexion depuis le menu public', { timeout:90000 }, async t => {
    const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
      modeCatalogue:'v3', cataloguePublic:true, pdfHistoriques:true, titresMetier:true
    })
    t.after(() => hote.close())
    const navigateur = await ouvrir(t, moteur)
    const evaluer = expression => navigateur.evaluer(expression, true)
    const attendreRendu = (expression, message) => attendre(evaluer, expression, message)
    const connexion = 'document.querySelector(".navbar-nav a[href=\\"/administration\\"]")'
    async function naviguer(chemin) {
      await navigateur.naviguer(origine + chemin)
      await attendreRendu('location.pathname === ' + JSON.stringify(chemin) +
        ' && Boolean(document.querySelector("main"))', chemin)
    }
    const ordreMenu = 'JSON.stringify([...document.querySelectorAll(".navbar-nav a")].map(a=>a.getAttribute("href")))'
    const verifierMenu = mobile => attendreRendu('(() => {' +
      'const lien = ' + connexion + '; if (!lien || lien.textContent.trim() !== "Connexion") return false;' +
      'const rect = lien.getBoundingClientRect();' +
      'const contact = document.querySelector(".navbar-nav a[href=\\"/Contact\\"]").getBoundingClientRect();' +
      'const nav = lien.closest("nav").getBoundingClientRect();' +
      'return rect.width > 0 && rect.left >= nav.left && rect.right <= nav.right &&' +
      'document.documentElement.scrollWidth <= innerWidth && ' +
      (mobile ? 'rect.top >= contact.bottom - 0.5' : 'rect.left >= contact.right - 0.5 && Math.abs(rect.top + rect.height/2 - contact.top - contact.height/2) < 3') +
      ';})()', 'Disposition du menu sans débordement')
    if (moteur === 'chrome') await navigateur.taille(1366, 880)
    for (const chemin of navigation.slice(0, -1)) {
      await naviguer(chemin)
      const mobile = await evaluer('innerWidth < 992')
      if (mobile) await evaluer('document.querySelector(".navbar-toggler").click()')
      await verifierMenu(mobile).catch(async erreur => {
        erreur.message += ' — ' + await evaluer('JSON.stringify({ vue:location.pathname, largeur:innerWidth,' +
          'document:document.documentElement.scrollWidth, ouvert:document.querySelector(".navbar-toggler")?.ariaExpanded,' +
          'rectangles:[...document.querySelectorAll(".navbar-nav li:nth-last-child(-n+2), nav")].map(n=>n.getBoundingClientRect().toJSON()) })')
        throw erreur
      })
      assert.deepEqual(JSON.parse(await evaluer(ordreMenu)), navigation)
    }
    if (moteur === 'chrome') {
      await navigateur.taille(992, 880)
      await verifierMenu(false)
    }

    for (const largeur of moteur === 'chrome' ? [390, 320] : []) {
      await naviguer('/AccueilDeLoisirs')
      await navigateur.taille(largeur, 850)
      await attendreRendu('innerWidth === ' + largeur, 'Largeur mobile')
      await evaluer('if (!document.querySelector("#navbarSupportedContent.show")) document.querySelector(".navbar-toggler").click()')
      await verifierMenu(true)
      assert.deepEqual(JSON.parse(await evaluer(ordreMenu)), navigation)
    }
    await evaluer(connexion + '.click()')
    await attendreRendu('location.pathname === "/administration" && [...document.querySelectorAll("button")]' +
      '.some(b => b.textContent.trim() === "Se connecter")', 'Ouverture de l’administration sans session')

    const authentification = await evaluer('fetch("/api/auth/sign-in/username", { method:"POST",' +
      'headers:{"content-type":"application/json"}, body:JSON.stringify({ username:"test_compte", password:' +
      JSON.stringify(password) + ' }) }).then(r => r.status)')
    assert.equal(authentification, 200)
    if (moteur === 'chrome') await navigateur.taille(1366, 880)
    await navigateur.naviguer(origine + '/administration')
    const cliquer = async (selecteur, libelle) => {
      const bouton = '[...document.querySelectorAll(' + JSON.stringify(selecteur) + ')]' +
        '.find(b => !b.disabled && b.textContent.trim().includes(' + JSON.stringify(libelle) + '))'
      await attendreRendu('Boolean(' + bouton + ')', libelle)
      await evaluer(bouton + '.click()')
    }
    await cliquer('nav button', 'Documents administratifs')
    await cliquer('.gestion-documents-pages button', 'Dossier').catch(async erreur => {
      erreur.message += ' — ' + await evaluer('document.querySelector("main")?.innerText.slice(0, 450)')
      throw erreur
    })
    const emplacements = 'document.querySelector("[aria-label=\\"Emplacements publics\\"]")'
    await attendreRendu('Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Modale d’édition')
    assert(await evaluer('document.querySelector(".gestion-modale[open]").textContent.includes("Lien historique : DossierInscription.pdf")'))
    assert.equal(await evaluer(emplacements + '.querySelectorAll("li").length'), 3)
    const titre = 'Dossier partagé – titre corrigé'
    await evaluer('(() => { const champ = document.querySelector("#document-titre");' +
      'Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(champ,' + JSON.stringify(titre) + ');' +
      'champ.dispatchEvent(new Event("input",{bubbles:true})); })()')
    await cliquer('button[type=submit]', 'Publier les modifications')
    await attendreRendu('[...' + emplacements + '.querySelectorAll("li")].every(li=>li.textContent.includes(' +
      JSON.stringify(titre) + '))', 'Titre publié commun aux trois emplacements dans la modale')

    for (const chemin of ['/', '/AccueilDeLoisirs', '/Periscolaire']) {
      await naviguer(chemin)
      await attendreRendu('document.querySelector("main a[href=\\"/docs/DossierInscription.pdf\\"]")?.textContent.trim() === ' +
        JSON.stringify(titre), 'Titre public ' + chemin)
    }
    const document = Object.values(releverCatalogue().documents).find(doc => doc.slot === 'dossier-inscription')
    assert.equal(document.current.title, titre)
    assert.equal(document.next, null)
  })
}
