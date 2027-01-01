import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const lanceur = fileURLToPath(new URL('../../scripts/recette/lancer-neon-a.ps1',import.meta.url))
const hote = 'ep-dark-cell-bhdd8mor.c-10.eu-central-1.aws.neon.tech'
const uriFictive = 'postgresql://fr_recette_service:fixture%26locale@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

function lancerDepuisCmd(source) {
  const cmd = Buffer.from(source,'utf16le').toString('base64')
  return spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',cmd],{
    cwd:process.env.WINDIR, encoding:'utf8', timeout:15_000
  })
}

function valeurPowerShell(valeur) {
  const encoded = Buffer.from(valeur,'utf16le').toString('base64')
  return `[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encoded}'))`
}

test('CMD transmet des saisies masquées synthétiques et distingue les altérations du collage', {
  timeout:40_000, skip:process.platform !== 'win32'
}, async t => {
  const cas = [
    { nom:'espace insécable', caractere:'\u00a0', point:'U+00A0' },
    { nom:'BOM', caractere:'\ufeff', point:'U+FEFF', auDebut:true },
    { nom:'tabulation interne', caractere:'\t', point:'U+0009', interne:true },
    { nom:'fin de ligne présente dans le presse-papiers seul', caractere:'\r\n', point:'U+000D', collageDifferent:true },
    { nom:'Échappement', caractere:'\u001b', point:'U+001B' },
    { nom:'NUL impossible à transmettre sous Windows', caractere:'\u0000', point:'U+0000', refuserTransport:true },
    { nom:'format invisible au-delà du BMP', caractere:'\u{e0001}', point:'U+E0001' }
  ]
  for (const { nom, caractere, point, auDebut, interne, collageDifferent, refuserTransport } of cas) {
    await t.test(nom, () => {
      const collee = auDebut ? caractere + uriFictive : interne
        ? uriFictive.slice(0,20) + caractere + uriFictive.slice(20)
        : uriFictive + caractere
      const saisie = collageDifferent ? uriFictive : collee
      const programme = `
function Read-Host { param([string]$Prompt,[switch]$AsSecureString)
    if (-not $AsSecureString) { throw 'Invite non masquee' }
    $masque = [Security.SecureString]::new()
    foreach ($c in (${valeurPowerShell(saisie)}).ToCharArray()) { $masque.AppendChar($c) }
    $masque.MakeReadOnly()
    $masque
}
function Get-Clipboard { param([switch]$Raw,[string]$Format,[string]$TextFormatType)
    if (-not $Raw) { throw 'Lecture non brute' }
    ${valeurPowerShell(collee)}
}
& '${lanceur}' -ComparerCollageDirect`
      const resultat = lancerDepuisCmd(programme)
      const sortie = resultat.stdout ?? ''
      assert(!sortie.includes(hote) && !sortie.includes('fixture%26locale'))
      assert.equal(resultat.status, collageDifferent ? 0 : 1)
      assert(sortie.includes('NEON_A DIRECT PRESSE_PAPIERS ' + (collageDifferent ? 'DIFFERENT' : 'IDENTIQUE')))
      assert(sortie.includes('NEON_A DIRECT RECUPERATION_ANCIENNE IDENTIQUE'))
      if (refuserTransport) {
        assert(sortie.includes('TRANSMISSION REFUSEE_NUL') && !sortie.includes('PREFLIGHT_URI'))
      } else {
        assert(sortie.includes('TRANSMISSION IDENTIQUE'))
        if (!collageDifferent) assert(sortie.split(/\r?\n/).some(ligne => ligne.includes('CARACTERE_RECU') && ligne.includes(point)))
      }
      assert(sortie.split(/\r?\n/).some(ligne => ligne.includes('PRESSE_PAPIERS_CARACTERE') && ligne.includes(point)))
    })
  }
})

test('le lanceur refuse de combiner le diagnostic de collage et un passage connecté', {
  skip:process.platform !== 'win32'
}, () => {
  const resultat = lancerDepuisCmd(`
function Read-Host { throw 'INVITE_INATTENDUE' }
& '${lanceur}' -ComparerCollageDirect -QualificationConnectee
`)
  assert.equal(resultat.status,1)
  assert(!resultat.stderr.includes('INVITE_INATTENDUE'))
  assert(!resultat.stdout.includes('PREFLIGHT'))
})
