import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const harnais = process.env.FR_HARNAIS_CHROME
assert(harnais, 'Chemin du harnais Chrome local requis')
const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(harnais))
const adresse = 'http://127.0.0.1:5187/ateliers/administration/'

test('connexion et tableau de bord de direction sur données synthétiques', async t => {
  const { envoyer, evaluer, capture, erreurs } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('Page.navigate', { url: adresse })
  await attendre(() => evaluer('document.querySelector("dialog")?.open'), 'Modale de connexion accessible')
  await attendre(() => evaluer('[...document.images].every(img => img.complete && img.naturalWidth > 0)'), 'Images locales chargées')
  await capture('connexion')

  await evaluer('document.querySelector(".lien-aide").click()')
  assert.match(await evaluer('document.querySelector("dialog h2").textContent'), /perdu/)
  await evaluer('document.querySelector(".secondaire").click()')
  await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await attendre(() => evaluer('!document.querySelector("dialog")?.open && document.activeElement.textContent === "Connexion"'), 'Échap et retour du focus')
  await evaluer('document.querySelector("header nav button").click()')

  async function remplir(identifiant, motDePasse) {
    for (const [id, texte] of [['identifiant', identifiant], ['mot-de-passe', motDePasse]]) {
      await evaluer(`(() => { const champ = document.getElementById(${JSON.stringify(id)}); champ.focus(); champ.select() })()`)
      await envoyer('Input.insertText', { text: texte })
    }
  }
  await remplir('direction-demo', 'Invalide')
  assert.equal(await evaluer('document.querySelector("#identifiant").value.length'), 'direction-demo'.length)
  assert.equal(await evaluer('document.querySelector("#mot-de-passe").value.length'), 'Invalide'.length)
  await evaluer('document.querySelector("dialog form").requestSubmit()')
  await attendre(() => evaluer('Boolean(document.querySelector("[role=alert]"))'), 'Erreur de connexion affichée')
  assert.equal(await evaluer('document.querySelector("#identifiant").value'), 'direction-demo')
  assert.equal(await evaluer('document.querySelector("#mot-de-passe").value'), '')
  await remplir('direction-demo', 'Demo-Familles-2026')
  await evaluer('document.querySelector(".champ-secret button").click()')
  assert.equal(await evaluer('document.querySelector("#mot-de-passe").type'), 'text')
  await evaluer('document.querySelector(".champ-secret button").click()')
  await evaluer('document.querySelector("[type=submit]").click()')
  await attendre(() => evaluer('document.querySelector("main h1")?.textContent === "Tableau de bord"'), 'Tableau de bord accessible')
  assert.equal(await evaluer('document.documentElement.scrollWidth <= innerWidth'), true)
  assert.equal(await evaluer('document.querySelectorAll(".activites li").length'), 5)
  await capture('tableau-direction')
  await evaluer('document.querySelectorAll(".indicateur")[1].click()')
  assert.equal(await evaluer('document.querySelectorAll(".suivis li").length'), 1)
  await evaluer('document.querySelector(".suivis .lien-aide").click()')
  assert.equal(await evaluer('document.querySelectorAll(".suivis li").length'), 5)
  await evaluer('document.querySelector(".raccourcis button").click()')
  assert.match(await evaluer('document.querySelector("[role=status]").textContent'), /Ajouter un menu/)
  await evaluer('document.querySelector(".avatar").click()')
  await evaluer('document.querySelector(".panneau-entete .secondaire").click()')
  await attendre(() => evaluer('document.querySelector("dialog")?.open'), 'Déconnexion et retour au site de démonstration')
  assert.deepEqual(erreurs, [])
})
