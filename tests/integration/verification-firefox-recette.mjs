import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { pagesAdministratives } from '../../shared/emplacements-administratifs.js'

test('Firefox attend les vues publiques et vérifie les seize liens sur le candidat persistant', { timeout: 60_000 }, async t => {
  const origine = 'http://127.0.0.1:4188'
  const executable = process.env.FR_FIREFOX_LOCAL
  assert(executable, 'Firefox local requis')
  const profil = await mkdtemp(join(tmpdir(), 'fr-firefox-recette-'))
  await writeFile(join(profil, 'user.js'), [
    'user_pref("network.proxy.type", 1);',
    'user_pref("network.proxy.http", "127.0.0.1");',
    'user_pref("network.proxy.http_port", 9);',
    'user_pref("network.proxy.ssl", "127.0.0.1");',
    'user_pref("network.proxy.ssl_port", 9);',
    'user_pref("network.proxy.no_proxies_on", "127.0.0.1");',
    'user_pref("datareporting.healthreport.uploadEnabled", false);'
  ].join('\n'))
  const firefox = spawn(executable, ['-headless', '-no-remote', '-profile', profil, '--remote-debugging-port', '0'],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, MOZ_HEADLESS_WIDTH: '1360', MOZ_HEADLESS_HEIGHT: '900' } })
  t.after(() => firefox.kill())
  const adresse = await new Promise((ok, non) => {
    let sortie = ''
    const delai = setTimeout(() => non(new Error('Firefox BiDi indisponible')), 10000)
    function lire(contenu) {
      sortie += contenu
      const url = sortie.match(/BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/)
      if (url) { clearTimeout(delai); ok(url[1]) }
      if (sortie.length > 65536) non(new Error('Sortie Firefox hors limite'))
    }
    firefox.stdout.on('data', lire)
    firefox.stderr.on('data', lire)
    firefox.once('error', non)
  })
  const ws = new WebSocket(adresse + '/session')
  await once(ws, 'open')
  t.after(() => ws.close())
  let compteur = 0
  function envoyer(method, params = {}) {
    const id = ++compteur
    return new Promise((ok, non) => {
      const delai = setTimeout(() => {
        ws.removeEventListener('message', reception)
        non(new Error('Délai Firefox ' + method))
      }, 7000)
      function reception(evenement) {
        const reponse = JSON.parse(evenement.data)
        if (reponse.id !== id) return
        clearTimeout(delai)
        ws.removeEventListener('message', reception)
        if (reponse.type === 'error') non(new Error(method + ' : ' + reponse.error))
        else ok(reponse.result)
      }
      ws.addEventListener('message', reception)
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  await envoyer('session.new', { capabilities: { alwaysMatch: {} } })
  const { contexts: [{ context }] } = await envoyer('browsingContext.getTree')
  async function evaluer(expression) {
    const resultat = await envoyer('script.evaluate', { expression, target: { context }, awaitPromise: false })
    assert.equal(resultat.type, 'success')
    return resultat.result.value
  }
  async function attendre(expression) {
    for (let tentative = 0; tentative < 30; tentative++) {
      if (await evaluer(expression)) return
      await pause(120)
    }
    assert.fail('Vue publique attendue sur Firefox')
  }
  for (const { route, liens } of pagesAdministratives) {
    await envoyer('browsingContext.navigate', { context, url: origine + route, wait: 'complete' })
    const urls = liens.map(({ fichier }) => '/docs/' + fichier)
    await attendre(`Boolean(document.querySelector('main h1')) && ${JSON.stringify(urls)}.every(href =>
      [...document.querySelectorAll('a[href]')].some(lien => new URL(lien.href).pathname === href))`)
  }
  await attendre("Boolean(document.querySelector('.planning-miniature')?.naturalWidth)")
  const dossier = process.env.FR_CAPTURES_LOCALES
  if (dossier) {
    const { data } = await envoyer('browsingContext.captureScreenshot', { context })
    const largeur = await evaluer('innerWidth')
    await writeFile(join(dossier, 'firefox-restauration-qualifiee-' + largeur + '.png'), Buffer.from(data, 'base64'))
  }
})
