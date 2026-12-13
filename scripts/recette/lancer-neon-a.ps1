# Le passage connecte exige une option distincte. Sans option, le prevol reste hors reseau.
[CmdletBinding()]
param([switch]$QualificationConnectee)

$ErrorActionPreference = 'Stop'
$prototype = Join-Path ([System.IO.Path]::GetTempPath()) 'familles-rurales-prototypes-38c20f09/scram'
$scriptNeon = Join-Path $PSScriptRoot 'qualifier-neon-a.mjs'
$verrou = Join-Path $prototype 'package-lock.json'
$empreinteScript = '0D0F141D3BBFAC4CBA063BC619253437752668ACBB5772C9A84D90F0C472A0E8'
$empreinteVerrou = '87368F12459F79D40E44D201CC040D719E46549442FF8FB4061C7D3176FB3BA2'
$enfant = $null
$direct = $null
$pooler = $null
$phase = 'VERIFIER_FICHIERS'

try {
    $source = [System.IO.File]::ReadAllText($scriptNeon) -replace "`r`n", "`n"
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try { $hashSource = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($source))).Replace('-', '') }
    finally { $sha256.Dispose() }
    if ($hashSource -cne $empreinteScript -or (Get-FileHash -Algorithm SHA256 -LiteralPath $verrou).Hash -cne $empreinteVerrou) {
        throw 'Fichiers differents de la qualification'
    }
    $mode = if ($QualificationConnectee) { '--recette-approuvee' } else { '--prevol-local' }
    $phase = 'PREPARER_PROCESSUS'
    $lancement = New-Object System.Diagnostics.ProcessStartInfo
    $lancement.FileName = (Get-Command node.exe -CommandType Application).Source
    $lancement.WorkingDirectory = $prototype
    $lancement.Arguments = '"' + $scriptNeon + '" ' + $mode
    $lancement.UseShellExecute = $false
    $lancement.EnvironmentVariables.Clear()
    foreach ($nom in @('SystemRoot', 'WINDIR', 'PATH', 'TEMP', 'TMP', 'USERPROFILE')) {
        $valeur = [Environment]::GetEnvironmentVariable($nom)
        if ($null -ne $valeur) { $lancement.EnvironmentVariables[$nom] = $valeur }
    }

    $phase = 'SAISIE_DIRECTE'
    $direct = Read-Host 'URI directe avec sslmode=verify-full et channel_binding=require' -AsSecureString
    if ($null -eq $direct -or $direct.Length -eq 0) { throw 'Saisie incomplete' }
    $phase = 'SAISIE_POOLER'
    $pooler = Read-Host 'URI pooler avec sslmode=verify-full et channel_binding=require' -AsSecureString
    if ($null -eq $pooler -or $pooler.Length -eq 0) { throw 'Saisie incomplete' }
    $phase = 'TRANSMETTRE_AU_PROCESSUS'
    $lancement.EnvironmentVariables['FR_RECETTE_PG_DIRECT'] = [pscredential]::new('direct', $direct).GetNetworkCredential().Password
    $lancement.EnvironmentVariables['FR_RECETTE_PG_POOLER'] = [pscredential]::new('pooler', $pooler).GetNetworkCredential().Password
    $phase = 'DEMARRER_PROCESSUS'
    try { $enfant = [System.Diagnostics.Process]::Start($lancement) }
    finally {
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_DIRECT')
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_POOLER')
    }

    $phase = 'ATTENDRE_PROCESSUS'
    $enfant.WaitForExit()
    exit $enfant.ExitCode
}
catch {
    [Console]::Error.WriteLine('NEON_A LANCEUR ' + $phase + ' ECHEC_LOCAL')
    exit 1
}
finally {
    if ($null -ne $direct) { $direct.Dispose() }
    if ($null -ne $pooler) { $pooler.Dispose() }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
