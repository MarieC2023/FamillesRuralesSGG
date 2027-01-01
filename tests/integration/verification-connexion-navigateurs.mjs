import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { codeFictif, histoire, password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrir, attendre } from './navigateur-local.mjs'

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' couvre l’enrôlement TOTP et la connexion suivante sans données persistantes', { timeout: 60000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({ role: 'SUPER_ADMIN' })
    t.after(() => hote.close())
    const { naviguer, taille, evaluer, capture, touche } = await ouvrir(t, moteur)
    const attendrePage = (expression, message) => attendre(evaluer, expression, message)
    function saisir(id, valeur) {
      return evaluer(`(() => {
        const element = document.getElementById(${JSON.stringify(id)});
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(valeur)});
        element.dispatchEvent(new Event('input', { bubbles: true }));
      })()`)
    }
    async function entrerDans(id) {
      await evaluer('document.getElementById(' + JSON.stringify(id) + ').focus()')
      await touche('Enter')
    }
    async function connexion(champ = 'identifiant') {
      await attendrePage("Boolean(document.querySelector('.gestion-entree-actions button:not(:disabled)'))", 'Bouton Connexion')
      await evaluer("document.querySelector('.gestion-entree-actions button:not(:disabled)').click()")
      await attendrePage("Boolean(document.querySelector('dialog[open]'))", 'Dialogue de connexion')
      assert(await evaluer("document.activeElement?.id === 'identifiant'"), 'Le focus initial est sur l’identifiant')
      await saisir('identifiant', 'test_compte')
      await saisir('mot-de-passe', password)
      await attendrePage("document.querySelector('#mot-de-passe').type === 'password'", 'Mot de passe de nouveau masqué')
      await evaluer("document.querySelector('button[aria-controls=mot-de-passe]').focus()")
      assert(await evaluer("document.activeElement?.getAttribute('aria-controls')==='mot-de-passe'"), 'Bouton rejoint par focus')
      await touche('Space')
      await attendrePage("document.querySelector('#mot-de-passe').type === 'text' && document.activeElement.getAttribute('aria-controls') === 'mot-de-passe'", 'Affichage clavier et focus conservé')
      await touche('Enter')
      assert(await evaluer("document.querySelector('#mot-de-passe').type === 'password' && !document.querySelector('form[aria-busy=true]')"), 'Entrée sur le bouton de visibilité ne soumet pas')
      await entrerDans(champ)
    }
    await naviguer(origine + '/administration')
    if (moteur === 'chrome') await taille(1360, 900)
    await connexion()
    await attendrePage("document.querySelector('dialog')?.textContent.includes('Étape 1 sur 3')", 'Confirmation du mot de passe')
    assert(await evaluer("document.activeElement?.id === 'mot-de-passe' && document.querySelector('#mot-de-passe')?.value === ''"))
    await capture('confirmation')
    await saisir('mot-de-passe', password)
    await entrerDans('mot-de-passe')
    await attendrePage("Boolean(document.querySelector('dialog svg.qr-auth path'))", 'QR local')
    assert(await evaluer("!document.querySelector('dialog details')?.open && !document.querySelector('.codes-recuperation')"))
    const cle = await evaluer("document.querySelector('dialog details code').textContent")
    for (const [largeur, hauteur] of [[768, 1024], [390, 844], [680, 450], [1360, 900]]) {
      await taille(largeur, hauteur)
      assert(await evaluer("document.querySelector('dialog').getBoundingClientRect().width <= innerWidth && document.querySelector('.qr-auth').getBoundingClientRect().width > 160"))
    }
    await evaluer("document.querySelector('.qr-auth path').style.visibility = 'hidden'")
    await capture('association-qr-masque')
    const code = codeFictif('otpauth://totp/test?secret=' + cle)
    await saisir('code-connexion', String((Number(code) + 1) % 1000000).padStart(6, '0'))
    await entrerDans('code-connexion')
    await attendrePage("Boolean(document.querySelector('dialog [role=alert]'))", 'Code incorrect refusé')
    await saisir('code-connexion', code)
    await entrerDans('code-connexion')
    await attendrePage("Boolean(document.querySelector('.codes-recuperation'))", 'Codes présentés après vérification')
    assert(await evaluer("!document.querySelector('.qr-auth')"))
    await evaluer("document.querySelector('.codes-recuperation').style.visibility = 'hidden'")
    await capture('recuperation-codes-masques')
    await evaluer("document.querySelector('dialog button.principal').click()")
    await attendrePage("Boolean(document.querySelector('.gestion-titre h1'))", 'Accès administration')
    await evaluer("fetch('/api/auth/sign-out',{ method:'POST' })")
    await pause(300)
    await naviguer(origine + '/administration')
    await connexion('mot-de-passe')
    await attendrePage("Boolean(document.querySelector('#code-connexion'))", 'Code à la connexion suivante')
    assert(await evaluer("document.activeElement?.id === 'code-connexion'"))
    assert(await evaluer("!document.querySelector('.qr-auth') && !document.querySelector('.progression-auth')"))
    if (moteur === 'chrome') {
      const densite = await evaluer('devicePixelRatio')
      await naviguer('chrome://settings/appearance')
      await attendrePage("typeof chrome.settingsPrivate?.setDefaultZoom === 'function'", 'Réglage natif du zoom disponible')
      await evaluer('chrome.settingsPrivate.setDefaultZoom(2)')
      await naviguer(origine + '/administration')
      await attendrePage(`devicePixelRatio === ${densite * 2}`, 'Zoom natif à 200 %')
      await connexion()
      await attendrePage("Boolean(document.querySelector('#code-connexion'))", 'Vérification lisible à 200 %')
      assert(await evaluer("document.querySelector('dialog').getBoundingClientRect().right <= innerWidth && document.querySelector('#code-connexion').getBoundingClientRect().right <= innerWidth"))
    }
  })
}

for (const role of ['ADMIN', 'MANAGER']) {
  test(role + ' accède directement à l’administration après activation', { timeout: 30000 }, async t => {
    const fixture = await histoire(role, { comptesExemple: true })
    const reference = '00000000-0000-4000-8000-000000000022'
    const activation = '1123-6415'
    let postSansFragment = false
    const { hote, origine } = await lancerRecetteLocale({
      role,
      fixtureAuth: {
        ...fixture,
        async handler(request) {
          const url = new URL(request.url)
          if (url.pathname !== '/api/auth/invitation/activer') return fixture.handler(request)
          const corps = await request.json()
          postSansFragment = request.method === 'POST' && !url.search && !url.hash &&
            corps.reference === reference && corps.code === activation && corps.password === password
          return postSansFragment ? Response.json({ ok: true, identifiant: 'test_compte' }) : new Response(null, { status: 400 })
        }
      }
    })
    t.after(() => hote.close())
    const { naviguer, evaluer, capture, touche } = await ouvrir(t, role === 'ADMIN' ? 'chrome' : 'firefox')
    await naviguer(origine + '/administration/activation#' + reference)
    await attendre(evaluer, "Boolean(document.querySelector('#activation-code')) && !location.hash", 'Formulaire sans fragment')
    assert(await evaluer("[...document.querySelectorAll('.champ-secret input')].every(champ => champ.type === 'password')"))
    await evaluer("document.querySelector('button[aria-controls=activation-password]').click()")
    assert(await evaluer("document.querySelector('#activation-password').type === 'text' && document.querySelector('#activation-confirmation').type === 'password'"))
    await evaluer("document.querySelector('button[aria-controls=activation-password]').click()")
    if (role === 'ADMIN') await capture('activation')
    await evaluer(`(() => {
      document.querySelector('#activation-code').value = ${JSON.stringify(activation)};
      document.querySelector('#activation-password').value = ${JSON.stringify(password)};
      document.querySelector('#activation-confirmation').value = ${JSON.stringify(password)};
      document.querySelector('#activation-confirmation').focus();
    })()`)
    await touche('Enter')
    await attendre(evaluer, "location.pathname === '/administration'", 'Accès administration après activation')
    assert(postSansFragment)
    assert(await evaluer("!document.querySelector('#code-connexion')"))
  })
}
for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' actualise le Retry-After sans requêtes ni nouvelle navigation', { timeout: 45_000 }, async t => {
    const fixture = await histoire('ADMIN', { comptesExemple: true })
    const titulaire = fixture.data.user.find(compte => compte.username === 'restauration_41')
    fixture.data.account.push({ ...fixture.data.account[0], id: titulaire.id, userId: titulaire.id, accountId: titulaire.id })
    let connexions = 0
    const { hote, origine } = await lancerRecetteLocale({ fixtureAuth: { ...fixture,
      handler(request) {
        if (new URL(request.url).pathname === '/api/auth/sign-in/username' && ++connexions === 1) {
          return Response.json({ erreur: 'TROP_DE_TENTATIVES' }, { status: 429, headers: { 'Retry-After': '3' } })
        }
        return fixture.handler(request)
      }
    } })
    t.after(() => hote.close())
    const { naviguer, evaluer, capture } = await ouvrir(t, moteur)
    await naviguer(origine + '/administration')
    await attendre(evaluer, "Boolean(document.querySelector('.gestion-entree-actions button:not(:disabled)'))", 'Bouton Connexion')
    await evaluer("document.querySelector('.gestion-entree-actions button:not(:disabled)').click()")
    await attendre(evaluer, "Boolean(document.querySelector('dialog form'))", 'Formulaire de connexion')
    await evaluer("document.querySelector('dialog form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))")
    await attendre(evaluer, "document.querySelector('[role=timer]')?.textContent.includes('3 secondes')", 'Délai initial du serveur')
    assert(await evaluer("document.querySelector('dialog button[type=submit]').disabled"))
    await evaluer("document.querySelector('dialog form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))")
    await attendre(evaluer, "document.querySelector('[role=timer]')?.textContent.includes('2 secondes')", 'Décompte dynamique')
    await capture('connexion-decompte')
    await attendre(evaluer, "!document.querySelector('dialog button[type=submit]').disabled", 'Réactivation automatique')
    assert.equal(connexions, 1)
    for (let lot = 0; lot < 6; lot++) assert.equal(await evaluer(`(async () => {
      for (let index = 0; index < 4; index++) {
        const username = index % 2 ? 'test_compte' : 'restauration_41';
        const entree = await fetch('/api/auth/sign-in/username', { method:'POST', headers:{ 'Content-Type':'application/json' },
          body:JSON.stringify({ username, password:${JSON.stringify(password)} }) });
        if (entree.status !== 200) return entree.status;
        const sortie = await fetch('/api/auth/sign-out', { method:'POST' });
        if (sortie.status !== 200) return sortie.status;
      }
      return 200;
    })()`, true), 200)
  })
}
test('Le pied de page public tient dans les cinq largeurs de recette', { timeout: 45_000 }, async t => {
  const { hote, origine } = await lancerRecetteLocale()
  t.after(() => hote.close())
  const { naviguer, taille, evaluer, capture } = await ouvrir(t, 'chrome')
  for (const route of ['/Benevoles', '/TeamAnim', '/AccueilDeLoisirs']) {
    await naviguer(origine + route)
    await attendre(evaluer, "Boolean(document.querySelector('footer img'))", 'Pied de page du site')
    for (const largeur of [320, 390, 768, 1024, 1440]) {
      await taille(largeur, 850)
      assert(await evaluer(`document.querySelector('footer').getBoundingClientRect().right <= document.documentElement.clientWidth + 1
        && [...document.querySelectorAll('footer a')].every(lien => lien.getBoundingClientRect().right <= document.documentElement.clientWidth + 1)`),
      'Pied et liens dans la fenêtre ' + route + ' ' + largeur)
      if (route === '/Benevoles') {
        await evaluer('document.querySelector("footer").scrollIntoView({ block:"end", behavior:"instant" })')
        await attendre(evaluer, 'document.querySelector("footer").getBoundingClientRect().top < innerHeight - 80', 'Pied visible dans la capture')
        await capture('footer-public-' + largeur)
      }
    }
  }
})
