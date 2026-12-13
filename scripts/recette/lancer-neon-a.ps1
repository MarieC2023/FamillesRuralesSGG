# Lance la campagne approuvee avec les identifiants saisis dans ce terminal.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$prototype = Join-Path ([System.IO.Path]::GetTempPath()) 'familles-rurales-prototypes-38c20f09/scram'
$scriptNeon = Join-Path $prototype 'recette-neon.mjs'
$verrou = Join-Path $prototype 'package-lock.json'
$empreinteScript = 'F081C3BE00BD4DC2F82C4734EE90C49C74099A65CCC9618E0518EC8A35883BB1'
$empreinteVerrou = '87368F12459F79D40E44D201CC040D719E46549442FF8FB4061C7D3176FB3BA2'
$enfant = $null
$direct = $null
$pooler = $null

try {
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $scriptNeon).Hash -cne $empreinteScript -or
        (Get-FileHash -Algorithm SHA256 -LiteralPath $verrou).Hash -cne $empreinteVerrou) {
        throw 'Fichiers differents de la qualification'
    }
    $lancement = New-Object System.Diagnostics.ProcessStartInfo
    $lancement.FileName = (Get-Command node.exe -CommandType Application).Source
    $lancement.WorkingDirectory = $prototype
    $lancement.Arguments = 'recette-neon.mjs --recette-approuvee'
    $lancement.UseShellExecute = $false
    $lancement.EnvironmentVariables.Clear()
    foreach ($nom in @('SystemRoot', 'WINDIR', 'PATH', 'TEMP', 'TMP', 'USERPROFILE')) {
        $valeur = [Environment]::GetEnvironmentVariable($nom)
        if ($null -ne $valeur) { $lancement.EnvironmentVariables[$nom] = $valeur }
    }

    $direct = Read-Host 'URI directe avec sslmode=verify-full et channel_binding=require' -AsSecureString
    $pooler = Read-Host 'URI pooler avec sslmode=verify-full et channel_binding=require' -AsSecureString
    if ($direct.Length -eq 0 -or $pooler.Length -eq 0) { throw 'Saisie incomplete' }
    $lancement.EnvironmentVariables['FR_RECETTE_PG_DIRECT'] = [pscredential]::new('direct', $direct).GetNetworkCredential().Password
    $lancement.EnvironmentVariables['FR_RECETTE_PG_POOLER'] = [pscredential]::new('pooler', $pooler).GetNetworkCredential().Password
    try { $enfant = [System.Diagnostics.Process]::Start($lancement) }
    finally {
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_DIRECT')
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_POOLER')
    }

    $enfant.WaitForExit()
    exit $enfant.ExitCode
}
catch {
    [Console]::Error.WriteLine('LANCEUR_NEON_A_INCOMPLET')
    exit 1
}
finally {
    if ($null -ne $direct) { $direct.Dispose() }
    if ($null -ne $pooler) { $pooler.Dispose() }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
