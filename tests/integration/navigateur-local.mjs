import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { profilNavigateur } from './profils-navigateur-local.mjs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

async function ouvrir(t, moteur) {
  const firefox = moteur === 'firefox'
  const cycle = await profilNavigateur(t)
  const profil = cycle.dossier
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
  const navigateur = spawn(executable, args, {
    env: { ...process.env, TEMP: profil, TMP: profil, TMPDIR: profil },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  cycle.suivreProcessus(navigateur)
  const adresse = await new Promise((ok, non) => {
    let sortie = ''
    const delai = setTimeout(() => non(new Error('Débogage local indisponible')), 10000)
    function lire(contenu) {
      sortie = (sortie + contenu).slice(-4096)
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
  cycle.suivreSocket(ws, firefox ? 'session.end' : 'Browser.close')
  await once(ws, 'open')
  let compteur = 0
  function envoyer(method, params = {}) {
    if (method === 'Page.navigate' || method === 'browsingContext.navigate') {
      const cible = new URL(params.url)
      const local = cible.protocol === 'http:' && cible.hostname === '127.0.0.1' &&
        cible.port !== '' && cible.port !== '4188' && !cible.username && !cible.password
      assert(local || !firefox && cible.href === 'chrome://settings/appearance',
        'Navigation automatique hors du banc local jetable')
    }
    const id = ++compteur
    return new Promise((ok, non) => {
      const delai = setTimeout(() => {
        ws.removeEventListener('message', reception)
        non(new Error('Délai du navigateur pour ' + method))
      }, method === 'browsingContext.navigate' ? 20000 : 7000)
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
  async function touche(nom) {
    const { code, value, key = nom } = {
      Tab: { code: 9, value: '\uE004' },
      Enter: { code: 13, value: '\uE006' },
      Space: { code: 32, value: '\uE00D', key: ' ' },
      Escape: { code: 27, value: '\uE00C' },
      ArrowDown: { code: 40, value: '\uE015' }
    }[nom]
    if (firefox) {
      await envoyer('input.performActions', { context, actions: [{ type: 'key', id: 'clavier',
        actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] })
      return
    }
    for (const type of ['keyDown', 'keyUp']) {
      await envoyer('Input.dispatchKeyEvent', { type, key, code: nom, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code,
        ...(type === 'keyDown' && nom === 'Enter' ? { text: '\r' } : {}) })
    }
  }
  return {
    envoyer,
    naviguer: url => firefox ? envoyer('browsingContext.navigate', { context, url, wait: 'interactive' }) :
      envoyer('Page.navigate', { url }),
    taille: (width, height) => firefox ? envoyer('browsingContext.setViewport', { context, viewport: { width, height } }) :
      envoyer('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    touche,
    async clic(x, y) {
      if (firefox) {
        await envoyer('input.performActions', { context, actions: [{ type: 'pointer', id: 'souris',
          parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y },
            { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] })
        return
      }
      for (const type of ['mousePressed', 'mouseReleased']) {
        await envoyer('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      }
    },
    toucheTab: () => touche('Tab'),
    async evaluer(expression, attendrePromesse = false) {
      const res = firefox ? await envoyer('script.evaluate', { target: { context }, expression, awaitPromise: attendrePromesse }) :
        await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: attendrePromesse })
      if (res.type === 'exception' || res.exceptionDetails) throw new Error('Évaluation locale refusée')
      return res.result.value
    },
    async capture() { /* Captures suspendues pour tous les scénarios automatisés. */ }
  }
}

async function attendre(evaluer, expression, message, delai = 12000) {
  const fin = Date.now() + delai
  while (Date.now() < fin) {
    if (await evaluer(expression)) return
    await pause(120)
  }
  assert.fail(message)
}

export { ouvrir, attendre }
