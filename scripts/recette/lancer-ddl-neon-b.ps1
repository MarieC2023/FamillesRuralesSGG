# DDL Neon B. Depuis CMD, coller l'URI brute par clic droit.
[CmdletBinding()]
param([switch]$AdminPlusApprouve, [switch]$JournalApprouve)

$ErrorActionPreference = 'Stop'
$phase = 'VERIFIER_LANCEUR'
$variables = @()
$enfant = $null
$lancement = $null
$racine = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$empreintes = [ordered]@{
    'scripts/recette/qualifier-ddl-neon-b.mjs' = '0432428CB35DEFCF1CCD57AEE1E2286810260E18BFD8F9784D91D05CFDE78169'
    'scripts/recette/migrer-neon-b.mjs' = '3BDD9A5D1E2D736928245B742C4898288E5B3A7FFC786F9BA7B6BBB183882F2E'
    'scripts/recette/qualifier-neon-b.mjs' = 'DD03B30C15547921E94AEFC3AAA0D9AA91256C342341913F3796D8BF0A114B8F'
}

function Verifier-Empreinte([string]$Chemin, [string]$Attendue) {
    $source = [IO.File]::ReadAllText($Chemin).Replace([Environment]::NewLine, [string][char]10)
    $sha256 = [Security.Cryptography.SHA256]::Create()
    try { $obtenue = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($source))).Replace('-', '') }
    finally { $sha256.Dispose() }
    if ($obtenue -cne $Attendue) { throw 'EMPREINTE_LANCEUR_REFUSEE' }
}

function Lire-UriMasquee([string]$Libelle) {
    $entree = Read-Host "URI Neon B $Libelle (coller par clic droit, Ctrl+V interdit)" -AsSecureString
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
    foreach ($chemin in $empreintes.Keys) { Verifier-Empreinte (Join-Path $racine $chemin) $empreintes[$chemin] }
    $script = Join-Path $PSScriptRoot 'qualifier-ddl-neon-b.mjs'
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
        if ((-not $AdminPlusApprouve -and -not $JournalApprouve) -or $enfant.ExitCode -ne 0) { exit $enfant.ExitCode }
    } finally {
        $enfant.Dispose()
        $enfant = $null
    }

    $acces = [ordered]@{ AUTORITE = 'neondb_owner direct'; MIGRATION = 'fr_recette_migration direct' }
    foreach ($cle in $acces.Keys) {
        $phase = 'SAISIE_' + $cle
        $nom = 'FR_NEON_B_DDL_' + $cle
        $variables += $nom
        $lancement.EnvironmentVariables[$nom] = Lire-UriMasquee $acces[$cle]
    }

    $phase = 'LANCEMENT'
    $mode = if ($AdminPlusApprouve -and $JournalApprouve) { '--admin-plus-et-journal-approuves' }
        elseif ($AdminPlusApprouve) { '--admin-plus-approuve' }
        else { '--journal-approuve' }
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
    $connus = @('EMPREINTE_LANCEUR_REFUSEE','DELAI_INVENTAIRE','URI_ABSENTE',
        'URI_TRANSMISSION_NUL','URI_TRANSMISSION_UNICODE','DELAI_ETAT_A_RECONCILIER')
    $statut = if ($connus -contains $_.Exception.Message) { $_.Exception.Message } else { 'ECHEC_EXPURGE' }
    [Console]::Error.WriteLine('NEON_B DDL LANCEUR ' + $phase + ' ' + $statut)
    exit 1
}
finally {
    if ($null -ne $lancement) { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
