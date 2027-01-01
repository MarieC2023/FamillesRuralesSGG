# Depuis CMD, coller l'URI brute par clic droit.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('Inventaire','Initialiser','Parcours')]
    [string]$Etape,
    [switch]$RotationsConfirmees
)

$ErrorActionPreference = 'Stop'
$phase = 'VERIFIER_LANCEUR'
$variables = @()
$enfant = $null
$lancement = $null

function Verifier-Empreinte([string]$Chemin, [string]$Empreinte) {
    $source = [IO.File]::ReadAllText($Chemin).Replace([Environment]::NewLine, [string][char]10)
    $sha256 = [Security.Cryptography.SHA256]::Create()
    try { $obtenue = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($source))).Replace('-', '') }
    finally { $sha256.Dispose() }
    if ($obtenue -cne $Empreinte) { throw 'EMPREINTE_LANCEUR_REFUSEE' }
}

function Lire-UriMasquee([string]$Role) {
    $entree = Read-Host "URI Neon B $Role (coller par clic droit, Ctrl+V interdit)" -AsSecureString
    if ($null -eq $entree -or $entree.Length -eq 0) { throw 'URI_ABSENTE' }
    try {
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($entree)
        try { $valeur = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
        finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
        if ($valeur.IndexOf([char]0) -ge 0) { throw 'URI_TRANSMISSION_NUL' }
        $encodage = [Text.UnicodeEncoding]::new($false,$false,$true)
        try { [void]$encodage.GetByteCount($valeur) } catch { throw 'URI_TRANSMISSION_UNICODE' }
        return $valeur
    } finally { $entree.Dispose() }
}

try {
    if (($Etape -eq 'Parcours') -ne [bool]$RotationsConfirmees) { throw 'ATTESTATION_ROTATIONS_REQUISE' }
    $script = Join-Path $PSScriptRoot 'qualifier-persistance-neon-b.mjs'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../scripts/recette/qualifier-persistance-neon-b.mjs') '2774F2CCD18AFCE8B0BDC5FC3D9DA8AE6B6AE7FDDE66DE22D14DA4A352489663'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../scripts/recette/qualifier-neon-b.mjs') 'DD03B30C15547921E94AEFC3AAA0D9AA91256C342341913F3796D8BF0A114B8F'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../scripts/recette/migrer-neon-b.mjs') '3BDD9A5D1E2D736928245B742C4898288E5B3A7FFC786F9BA7B6BBB183882F2E'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../scripts/auth/runtime-postgres-js.js') '0A06BAF48D32B733A6E00AA96CC4BEFB1D4B4591D364D825AB691F2C734A09DD'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../server/documents/preparations-postgres.js') '74610871399F87BDD06FFE09FC4B03AE9DF0300CBA893083D7B6C51FABD19937'
    Verifier-Empreinte (Join-Path $PSScriptRoot '../../server/documents/alertes-techniques.js') '7DC9D71004A2791A13CCBA8C4305CBBDD37533E46E0DA9347B98270E61A23D40'

    $lancement = New-Object System.Diagnostics.ProcessStartInfo
    $lancement.FileName = (Get-Command node.exe -CommandType Application).Source
    $lancement.WorkingDirectory = $PSScriptRoot
    $lancement.UseShellExecute = $false
    $lancement.Arguments = '"' + $script + '" --inventaire'
    $lancement.EnvironmentVariables.Clear()
    foreach ($nom in @('SystemRoot','WINDIR','PATH','TEMP','TMP','USERPROFILE')) {
        $valeur = [Environment]::GetEnvironmentVariable($nom)
        if ($null -ne $valeur) { $lancement.EnvironmentVariables[$nom] = $valeur }
    }

    $phase = 'INVENTAIRE'
    $enfant = [Diagnostics.Process]::Start($lancement)
    try {
        if (-not $enfant.WaitForExit(15000)) {
            if (-not $enfant.HasExited) { $enfant.Kill() }
            throw 'DELAI_INVENTAIRE'
        }
        if ($Etape -eq 'Inventaire' -or $enfant.ExitCode -ne 0) { exit $enfant.ExitCode }
    } finally {
        $enfant.Dispose()
        $enfant = $null
    }

    $roles = [ordered]@{ AUTORITE = 'neondb_owner direct' }
    $mode = '--initialiser'
    if ($Etape -eq 'Parcours') {
        $roles.Add('PREPARATION','fr_recette_preparation pooler')
        $roles.Add('ALERTES','fr_recette_alertes pooler')
        $mode = '--rotations-confirmees'
    }
    foreach ($cle in $roles.Keys) {
        $phase = 'SAISIE_' + $cle
        $nom = 'FR_NEON_B_PERSISTANCE_' + $cle
        $variables += $nom
        $lancement.EnvironmentVariables[$nom] = Lire-UriMasquee $roles[$cle]
    }

    $phase = 'LANCEMENT'
    $lancement.Arguments = '"' + $script + '" ' + $mode
    try { $enfant = [Diagnostics.Process]::Start($lancement) }
    finally { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    $phase = 'ATTENTE'
    if (-not $enfant.WaitForExit(300000)) {
        if (-not $enfant.HasExited) { $enfant.Kill() }
        throw 'DELAI_ETAT_A_RECONCILIER'
    }
    exit $enfant.ExitCode
}
catch {
    $connus = @('ATTESTATION_ROTATIONS_REQUISE','EMPREINTE_LANCEUR_REFUSEE','DELAI_INVENTAIRE',
        'URI_ABSENTE','URI_TRANSMISSION_NUL','URI_TRANSMISSION_UNICODE','DELAI_ETAT_A_RECONCILIER')
    $statut = if ($connus -contains $_.Exception.Message) { $_.Exception.Message } else { 'ECHEC_EXPURGE' }
    [Console]::Error.WriteLine('NEON_B LANCEUR ' + $phase + ' ' + $statut)
    exit 1
}
finally {
    if ($null -ne $lancement) { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
