import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { codeFictif, histoire, password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'

async function ouvrir(t, moteur) {
  const firefox = moteur === 'firefox'
  const profil = await mkdtemp(join(tmpdir(), 'fr-navigateur-auth-'))
  if (firefox) await writeFile(join(profil, 'user.js'), [
    'user_pref("network.proxy.type", 1);',
    'user_pref("network.proxy.http", "127.0.0.1");',
    'user_pref("network.proxy.http_port", 9);',
    'user_pref("network.proxy.ssl", "127.0.0.1");',
    'user_pref("network.proxy.ssl_port", 9);',
    'user_pref("network.proxy.no_proxies_on", "127.0.0.1");',
    'user_pref("datareporting.healthreport.uploadEnabled", false);'
  ].join('\n'))
  const executable = firefox ? process.env.FR_FIREFOX_LOCAL : process.env.FR_CHROME_LOCAL
  assert(executable, 'Navigateur local requis')
  const args = firefox ? ['-headless', '-no-remote', '-profile', profil, '--remote-debugging-port', '0']
    : ['--headless=new', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--proxy-server=http://127.0.0.1:9', '--user-data-dir=' + profil, '--remote-debugging-port=0', 'about:blank']
  const navigateur = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  t.after(() => navigateur.kill())
  const adresse = await new Promise((ok, non) => {
    let sortie = ''
    const delai = setTimeout(() => non(new Error('Débogage local indisponible')), 10000)
    function lire(contenu) {
      sortie += contenu
      const url = sortie.match(/(?:BiDi|DevTools) listening on (ws:\/\/127\.0\.0\.1:\d+)/)
      if (url) { clearTimeout(delai); ok(url[1]) }
    }
    navigateur.stdout.on('data', lire)
    navigateur.stderr.on('data', lire)
    navigateur.once('error', non)
  })
  const cible = firefox ? adresse + '/session' :
    (await fetch(adresse.replace('ws:', 'http:') + '/json/list').then(r => r.json()))[0].webSocketDebuggerUrl
  const ws = new WebSocket(cible)
  await once(ws, 'open')
  t.after(() => ws.close())
  let compteur = 0
  function envoyer(method, params = {}) {
    const id = ++compteur
    return new Promise((ok, non) => {
      const delai = setTimeout(() => {
        ws.removeEventListener('message', reception)
        non(new Error('Délai du navigateur pour ' + method))
      }, 7000)
      function reception(evenement) {
        const reponse = JSON.parse(evenement.data)
        if (reponse.id !== id) return
        clearTimeout(delai)
        ws.removeEventListener('message', reception)
        if (reponse.type === 'error' || reponse.error) non(new Error('Commande refusée : ' + method + ' (' + (reponse.error ?? reponse.message) + ')'))
        else ok(reponse.result)
      }
      ws.addEventListener('message', reception)
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  let context
  if (firefox) {
    await envoyer('session.new', { capabilities: { alwaysMatch: {} } })
    const { contexts } = await envoyer('browsingContext.getTree')
    context = contexts[0].context
  } else await envoyer('Page.enable')
  return {
    naviguer: url => firefox ? envoyer('browsingContext.navigate', { context, url, wait: 'complete' }) :
      envoyer('Page.navigate', { url }),
    taille: (width, height) => firefox ? envoyer('browsingContext.setViewport', { context, viewport: { width, height } }) :
      envoyer('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    async evaluer(expression) {
      const res = firefox ? await envoyer('script.evaluate', { target: { context }, expression, awaitPromise: false }) :
        await envoyer('Runtime.evaluate', { expression, returnByValue: true })
      if (res.type === 'exception' || res.exceptionDetails) throw new Error('Évaluation locale refusée')
      return res.result.value
    },
    async capture(nom) {
      const dossier = process.env.FR_CAPTURES_AUTH
      if (!dossier) return
      const { data } = firefox ? await envoyer('browsingContext.captureScreenshot', { context }) :
        await envoyer('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(dossier, moteur + '-' + nom + '.png'), Buffer.from(data, 'base64'))
    }
  }
}

async function attendre(evaluer, expression, message) {
  for (let i = 0; i < 50; i++) {
    if (await evaluer(expression)) return
    await pause(120)
  }
  assert.fail(message)
}

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' couvre l’enrôlement TOTP et la connexion suivante sans données persistantes', { timeout: 60000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({ role: 'SUPER_ADMIN' })
    t.after(() => hote.close())
    const { naviguer, taille, evaluer, capture } = await ouvrir(t, moteur)
    const attendrePage = (expression, message) => attendre(evaluer, expression, message)
    function saisir(id, valeur) {
      return evaluer(`(() => {
        const element = document.getElementById(${JSON.stringify(id)});
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(valeur)});
        element.dispatchEvent(new Event('input', { bubbles: true }));
      })()`)
    }
    async function connexion() {
      await attendrePage("Boolean(document.querySelector('.connexion-navigation'))", 'Bouton Connexion')
      await evaluer("document.querySelector('.connexion-navigation').click()")
      await attendrePage("Boolean(document.querySelector('dialog[open]'))", 'Dialogue de connexion')
      await saisir('identifiant', 'test_compte')
      await saisir('mot-de-passe', password)
      await evaluer("document.querySelector('dialog form').requestSubmit()")
    }
    await naviguer(origine)
    if (moteur === 'chrome') await taille(1360, 900)
    await connexion()
    await attendrePage("document.querySelector('dialog')?.textContent.includes('Étape 1 sur 3')", 'Confirmation du mot de passe')
    assert(await evaluer("document.activeElement?.id === 'titre-connexion' && document.querySelector('#mot-de-passe')?.value === ''"))
    await capture('confirmation')
    await saisir('mot-de-passe', password)
    await evaluer("document.querySelector('dialog form').requestSubmit()")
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
    await evaluer("document.querySelector('dialog form').requestSubmit()")
    await attendrePage("Boolean(document.querySelector('dialog [role=alert]'))", 'Code incorrect refusé')
    await saisir('code-connexion', code)
    await evaluer("document.querySelector('dialog form').requestSubmit()")
    await attendrePage("Boolean(document.querySelector('.codes-recuperation'))", 'Codes présentés après vérification')
    assert(await evaluer("!document.querySelector('.qr-auth')"))
    await evaluer("document.querySelector('.codes-recuperation').style.visibility = 'hidden'")
    await capture('recuperation-codes-masques')
    await evaluer("document.querySelector('dialog button.principal').click()")
    await attendrePage("location.pathname === '/administration'", 'Accès administration')
    await evaluer("fetch('/api/auth/sign-out',{ method:'POST' })")
    await pause(300)
    await naviguer(origine)
    await connexion()
    await attendrePage("Boolean(document.querySelector('#code-connexion'))", 'Code à la connexion suivante')
    assert(await evaluer("!document.querySelector('.qr-auth') && !document.querySelector('.progression-auth')"))
    if (moteur === 'chrome') {
      const densite = await evaluer('devicePixelRatio')
      await naviguer('chrome://settings/appearance')
      await attendrePage("typeof chrome.settingsPrivate?.setDefaultZoom === 'function'", 'Réglage natif du zoom disponible')
      await evaluer('chrome.settingsPrivate.setDefaultZoom(2)')
      await naviguer(origine)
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
    const { naviguer, evaluer, capture } = await ouvrir(t, 'chrome')
    await naviguer(origine + '/administration/activation#' + reference)
    await attendre(evaluer, "Boolean(document.querySelector('#activation-code')) && !location.hash", 'Formulaire sans fragment')
    if (role === 'ADMIN') await capture('activation')
    await evaluer(`(() => {
      document.querySelector('#activation-code').value = ${JSON.stringify(activation)};
      document.querySelector('#activation-password').value = ${JSON.stringify(password)};
      document.querySelector('#activation-confirmation').value = ${JSON.stringify(password)};
      document.querySelector('form').requestSubmit();
    })()`)
    await attendre(evaluer, "location.pathname === '/administration'", 'Accès administration après activation')
    assert(postSansFragment)
    assert(await evaluer("!document.querySelector('#code-connexion')"))
  })
}
