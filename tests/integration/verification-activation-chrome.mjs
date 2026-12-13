import assert from 'node:assert/strict'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('Chrome retire le fragment du lien et envoie le code et le mot de passe dans le corps du POST', { timeout:30_000 }, async t => {
  const reference = '00000000-0000-4000-8000-000000000022'
  const code = '0023-6415'
  const password = 'Mot de passe fictif pour l’invitation'
  let corps
  const hote = creerHoteDocumentaire({
    racine:'dist',
    routes:() => new Response(null, { status:404 }),
    async auth(requete) {
      const url = new URL(requete.url)
      if (requete.method !== 'POST' || url.pathname !== '/api/auth/invitation/activer' || url.search) {
        return new Response(null, { status:404 })
      }
      corps = await requete.json()
      return Response.json({ ok:true })
    }
  })
  hote.listen(0,'127.0.0.1')
  await once(hote,'listening')
  t.after(() => hote.close())
  const { envoyer, evaluer } = await ouvrirChromeRecette(t)
  const origine = 'http://127.0.0.1:' + hote.address().port
  await envoyer('Page.enable')
  await envoyer('Page.navigate',{ url:origine + '/administration/activation#' + reference })
  await attendre(() => evaluer('Boolean(document.querySelector("#activation-code")) && !location.hash'),'Formulaire sans fragment')
  await evaluer(`(() => {
    document.querySelector('#activation-code').value = ${JSON.stringify(code)};
    document.querySelector('#activation-password').value = ${JSON.stringify(password)};
    document.querySelector('#activation-confirmation').value = ${JSON.stringify(password)};
    document.querySelector('form').requestSubmit();
  })()`)
  await attendre(() => evaluer('document.querySelector("[role=status]")?.textContent.includes("Votre compte est activé")'),'Activation confirmée')
  assert.deepEqual(corps,{ reference,code,password })
})
