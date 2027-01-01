import assert from 'node:assert/strict'
import { test } from 'node:test'
import encodeQR from 'qr'
import decodeQR from 'qr/decode.js'
import { authentifierAdministration, messageAuth } from '../../src/admin/client.js'

test('le QR TOTP synthétique restitue exactement l’URI reçue et garde une marge de quatre modules', async t => {
  const uri = 'otpauth://totp/Familles%20Rurales:exemple?secret=JBSWY3DPEHPK3PXP&issuer=Familles%20Rurales&digits=6&period=30'
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/api/auth/two-factor/enable')
    return Response.json({ totpURI: uri, backupCodes: ['code-fictif'] })
  })
  const { configuration } = await authentifierAdministration({ etape: 'enrollement', valeur: 'confirmation fictive' })
  const grille = encodeQR(configuration.uri, 'raw', { border: 4, ecc: 'medium' })
  assert(grille.slice(0, 4).every(ligne => ligne.every(pixel => !pixel)))
  const echelle = 5
  const largeur = grille.length * echelle
  const pixels = new Uint8Array(largeur * largeur * 4)
  pixels.fill(255)
  for (let y = 0; y < largeur; y++) {
    for (let x = 0; x < largeur; x++) {
      if (grille[Math.floor(y / echelle)][Math.floor(x / echelle)]) {
        const index = (y * largeur + x) * 4
        pixels.fill(0, index, index + 3)
      }
    }
  }
  assert.ok(decodeQR({ width: largeur, height: largeur, data: pixels }) === uri, 'URI du QR conforme')
  assert.ok(new URL(configuration.uri).searchParams.get('secret') === configuration.cle, 'Clé manuelle conforme')
})

test('les erreurs d’activation distinguent les états explicitement confirmés par le serveur', () => {
  for (const [code, partie] of [['ACTIVATION_INVALIDE', 'incorrect'], ['ACTIVATION_EXPIREE', 'expiré'],
    ['ACTIVATION_DEJA_UTILISEE', 'déjà été utilisé']]) {
    assert(messageAuth({ statut: 401, code }).includes(partie))
  }
})
