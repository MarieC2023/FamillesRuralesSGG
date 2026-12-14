# Depuis CMD, coller l'URI brute par clic droit. Le mode connecte est limite a l'amorcage direct B.
[CmdletBinding()]
param(
    [ValidateSet('inventaire','autorite','migration','service','preparation','alertes')][string]$Etape = 'inventaire',
    [switch]$AmorcageConnecte
)

$ErrorActionPreference = 'Stop'
$scriptNeon = Join-Path $PSScriptRoot 'qualifier-neon-b.mjs'
$empreinteScript = 'DD03B30C15547921E94AEFC3AAA0D9AA91256C342341913F3796D8BF0A114B8F'
$scriptAmorcage = Join-Path $PSScriptRoot 'amorcer-neon-b.mjs'
$empreinteAmorcage = '1BEB87F42B852CDE753506FC3021005DFC3D7D203588ED808D5B614D977A2B29'
$variables = @()
$enfant = $null
$phase = 'VERIFIER_LANCEUR'

function Lire-UriMasquee([string]$Nom, [string]$Transport) {
    $entree = Read-Host "URI Neon B $Nom $Transport (coller par clic droit, Ctrl+V interdit dans cette invite)" -AsSecureString
    if ($null -eq $entree -or $entree.Length -eq 0) { throw 'URI_ABSENTE' }
    try {
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($entree)
        try { $valeur = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
        finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
        if ($valeur.IndexOf([char]0) -ge 0) { throw 'URI_TRANSMISSION_NUL' }
        $encodeur = [Text.UnicodeEncoding]::new($false,$false,$true)
        try { [void]$encodeur.GetByteCount($valeur) } catch { throw 'URI_TRANSMISSION_UNICODE' }
        return $valeur
    } finally { $entree.Dispose() }
}

function Verifier-Empreinte([string]$Chemin, [string]$Empreinte) {
    $source = [IO.File]::ReadAllText($Chemin) -replace "`r`n", "`n"
    $sha256 = [Security.Cryptography.SHA256]::Create()
    try { $hashSource = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($source))).Replace('-', '') }
    finally { $sha256.Dispose() }
    if ($hashSource -cne $Empreinte) { throw 'LANCEUR_EMPREINTE_INATTENDUE' }
}

try {
    if ($AmorcageConnecte -and $PSBoundParameters.ContainsKey('Etape')) { throw 'MODE_INCOMPATIBLE' }
    Verifier-Empreinte $scriptNeon $empreinteScript
    if ($AmorcageConnecte) { Verifier-Empreinte $scriptAmorcage $empreinteAmorcage }
    $lancement = New-Object System.Diagnostics.ProcessStartInfo
    $lancement.FileName = (Get-Command node.exe -CommandType Application).Source
    $lancement.WorkingDirectory = $PSScriptRoot
    $lancement.Arguments = '"' + $scriptNeon + '" --prevol-local ' + $Etape
    $lancement.UseShellExecute = $false
    $lancement.EnvironmentVariables.Clear()
    foreach ($nom in @('SystemRoot', 'WINDIR', 'PATH', 'TEMP', 'TMP', 'USERPROFILE')) {
        $valeur = [Environment]::GetEnvironmentVariable($nom)
        if ($null -ne $valeur) { $lancement.EnvironmentVariables[$nom] = $valeur }
    }

    if ($AmorcageConnecte) {
        $phase = 'VERIFIER_SQL_ET_PILOTE'
        $lancement.Arguments = '"' + $scriptAmorcage + '" --verifier-amorcage'
        $prevol = [Diagnostics.Process]::Start($lancement)
        try {
            if (-not $prevol.WaitForExit(15000)) {
                if (-not $prevol.HasExited) { $prevol.Kill() }
                throw 'DELAI_PREFLIGHT_DEPASSE'
            }
            if ($prevol.ExitCode -ne 0) { exit 1 }
        } finally { $prevol.Dispose() }
        $lancement.Arguments = '"' + $scriptAmorcage + '" --amorcage-neon-b-odd-king-71032936'
        $Etape = 'autorite'
    }

    $transports = switch ($Etape) {
        'autorite' { 'DIRECT' }
        'migration' { 'DIRECT' }
        'service' { 'DIRECT'; 'POOLER' }
        'preparation' { 'POOLER' }
        'alertes' { 'POOLER' }
    }
    foreach ($transport in $transports) {
        $phase = 'SAISIE_' + $transport
        $nom = 'FR_NEON_B_' + $transport
        $variables += $nom
        $lancement.EnvironmentVariables[$nom] = Lire-UriMasquee $Etape $transport
    }
    $phase = 'DEMARRER_PROCESSUS'
    try { $enfant = [Diagnostics.Process]::Start($lancement) }
    finally { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    $phase = 'ATTENDRE_PROCESSUS'
    if ($AmorcageConnecte) {
        if (-not $enfant.WaitForExit(120000)) {
            if (-not $enfant.HasExited) { $enfant.Kill() }
            throw 'DELAI_PASSAGE_ETAT_A_RECONCILIER'
        }
    } else { $enfant.WaitForExit() }
    exit $enfant.ExitCode
}
catch {
    $connus = @('URI_ABSENTE','URI_TRANSMISSION_NUL','URI_TRANSMISSION_UNICODE','LANCEUR_EMPREINTE_INATTENDUE','MODE_INCOMPATIBLE',
        'DELAI_PREFLIGHT_DEPASSE','DELAI_PASSAGE_ETAT_A_RECONCILIER')
    $statut = if ($connus -contains $_.Exception.Message) { $_.Exception.Message } else { 'ECHEC_LOCAL' }
    [Console]::Error.WriteLine('NEON_B LANCEUR ' + $phase + ' ' + $statut)
    exit 1
}
finally {
    if ($null -ne $lancement) { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
