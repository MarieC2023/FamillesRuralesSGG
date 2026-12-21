# Campagne Better Auth de Neon B. Depuis CMD, coller l'URI brute par clic droit.
[CmdletBinding()]
param([switch]$ParcoursApprouve)

$ErrorActionPreference = 'Stop'
$phase = 'VERIFIER_LANCEUR'
$variables = @()
$enfant = $null
$lancement = $null
$racine = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$empreintes = [ordered]@{
    'scripts/recette/qualifier-auth-neon-b.mjs' = '5E7038E20FA67EA036191BC6D44698B68A31B4E41F8487EF60E041BD8D713F44'
    'scripts/recette/nettoyer-fixtures-neon-b.mjs' = 'C68AE4C800E5DE4FABEB0F37E397D2CBB70EAE18491B3A1BA620B8563B12FF5F'
    'scripts/recette/parcours-auth-neon-b.mjs' = '82BD8A6C6A9AA43F752B19CB7275C3E093CEDAE6FFF395B6091F094341C68575'
    'scripts/recette/qualifier-sessions-neon-b.mjs' = '1947EC51AC765E5297D124024061B910603C1C485E3FEC6B8ADC91FEA0359FCA'
    'scripts/recette/migrer-neon-b.mjs' = '3BDD9A5D1E2D736928245B742C4898288E5B3A7FFC786F9BA7B6BBB183882F2E'
    'scripts/recette/qualifier-neon-b.mjs' = 'DD03B30C15547921E94AEFC3AAA0D9AA91256C342341913F3796D8BF0A114B8F'
    'scripts/auth/runtime-qualification-neon-b.js' = '105B10338CCA88D34A3C87D3E9C9356170688D655B53653EB3829CCBFA012A3B'
    'scripts/auth/runtime-postgres-js.js' = '0A06BAF48D32B733A6E00AA96CC4BEFB1D4B4591D364D825AB691F2C734A09DD'
    'package-lock.json' = '91ABE4F784065B5E0BF59D26C181051925F6802F0A24FCABE7F8473997500905'
    'server/auth/activation-code.js' = 'AD8F6AFFAD8C3B7B1CAE04E4F870584FC459E4C285384BF58A04716008991598'
    'server/auth/comptes.js' = '330416215506448E28EDB00F6AC969136FB2DA2E5F7DC509A3F252D6F3FA2C89'
    'server/auth/configuration.js' = 'C74A9D6EE51EB1F44DC700C7AE7DC57842E386378CBDAAC77C6995148C2CF70E'
    'server/auth/cookies.js' = 'B83B193467C5F17BEDE6E86C144A0288B23034B33205AC758552295E206DAD11'
    'server/auth/documentaire.js' = 'D5D8A40168DA15DFC0ECA1F0B77CFE6F662C025899B7F3C0DF900361F19BE6AE'
    'server/auth/http.js' = 'C54C47C037C68883406D1216BD2331A40ADD9651698472FE6673FDE45BCA0FB3'
    'server/auth/journal.js' = '688ADFF357F401BB9C6FFF527B8C9D605C460460F763B58EC908266D77380EBC'
    'server/auth/limitation.js' = 'BC9E8DCAE344A60C30DC70A59D3D2CE39F6712A73122BE451E029E46302218C6'
    'server/auth/limites.js' = '009A13801EB9DB321FA77F37F7C050A0E608F41BE59F7D49DF7EA2F751B59C0E'
    'server/auth/maintenance.js' = 'D6FBFD0EDC0F2205D7DB9FFE3DC638F8E349A2C9751BCA084212CA6CD49D0FB3'
    'server/auth/permissions.js' = '77B95C2F76C1C00E8E44187B49264950DA987A5002AC4AAD376B5FE02F8E8401'
    'server/auth/sessions.js' = '0CB2F083B30D5BA340816EBB63520A39430C923CB0D9050F5C26E815C7C87652'
    'server/auth/transaction.js' = '63EB2D82B9508A7C33B6EADE26BD433CBEF570CE2FF2C68F52F24FEFAC3EDEE7'
    'shared/espaces-administrables.js' = 'E0A4EEA896F67C08E5D06F148F3069D68E4DF025D0F4429E290138964A901715'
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
    $script = Join-Path $PSScriptRoot 'qualifier-auth-neon-b.mjs'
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
        if (-not $ParcoursApprouve -or $enfant.ExitCode -ne 0) { exit $enfant.ExitCode }
    } finally {
        $enfant.Dispose()
        $enfant = $null
    }

    $acces = [ordered]@{ DIRECT = 'fr_recette_service direct'; POOLER = 'fr_recette_service pooler'; MIGRATION = 'fr_recette_migration direct' }
    foreach ($cle in $acces.Keys) {
        $phase = 'SAISIE_' + $cle
        $nom = 'FR_NEON_B_AUTH_' + $cle
        $variables += $nom
        $lancement.EnvironmentVariables[$nom] = Lire-UriMasquee $acces[$cle]
    }

    $phase = 'LANCEMENT'
    $lancement.Arguments = '"' + $script + '" --parcours-auth-neon-b'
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
    [Console]::Error.WriteLine('NEON_B AUTH LANCEUR ' + $phase + ' ' + $statut)
    exit 1
}
finally {
    if ($null -ne $lancement) { foreach ($nom in $variables) { $lancement.EnvironmentVariables.Remove($nom) } }
    if ($null -ne $enfant) { $enfant.Dispose() }
}
