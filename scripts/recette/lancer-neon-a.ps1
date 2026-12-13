# Le passage connecte exige une option distincte. Sans option, le prevol reste hors reseau.
[CmdletBinding(DefaultParameterSetName='Prevol')]
param(
    [Parameter(Mandatory, ParameterSetName='Connecte')][switch]$QualificationConnectee,
    [Parameter(Mandatory, ParameterSetName='Collage')][switch]$ComparerCollageDirect
)

$ErrorActionPreference = 'Stop'
$prototype = Join-Path ([System.IO.Path]::GetTempPath()) 'familles-rurales-prototypes-38c20f09/scram'
$scriptNeon = Join-Path $PSScriptRoot 'qualifier-neon-a.mjs'
$verrou = Join-Path $prototype 'package-lock.json'
$empreinteScript = 'B71061758F3D7FF715FD22EAFF450631AF505096CA532ED24F47303A041DEA13'
$empreinteVerrou = '87368F12459F79D40E44D201CC040D719E46549442FF8FB4061C7D3176FB3BA2'
$enfant = $null
$direct = $null
$pooler = $null
$phase = 'VERIFIER_FICHIERS'

function Lire-SaisieMasquee([Security.SecureString]$Saisie) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Saisie)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function Ecrire-Caractere([string]$Transport, [string]$Etape, [string]$Valeur) {
    $position = 0
    for ($i = 0; $i -lt $Valeur.Length; $i++) {
        $position++
        $categorie = [Globalization.CharUnicodeInfo]::GetUnicodeCategory($Valeur, $i)
        if ([char]::IsSurrogatePair($Valeur, $i)) {
            $point = [char]::ConvertToUtf32($Valeur, $i)
            $i++
        } else {
            $point = [int]$Valeur[$i]
        }
        $nature = switch ($point) {
            0 { 'NUL' }
            9 { 'TABULATION' }
            10 { 'SAUT_LIGNE' }
            13 { 'RETOUR_CHARIOT' }
            32 { 'ESPACE' }
            160 { 'ESPACE_INSECABLE' }
            8203 { 'ESPACE_SANS_CHASSE' }
            8239 { 'ESPACE_FINE_INSECABLE' }
            65279 { 'BOM_OU_ESPACE_SANS_CHASSE_INSECABLE' }
            default {
                switch ($categorie) {
                    'Control' { 'CONTROLE' }
                    'Format' { 'FORMAT_INVISIBLE' }
                    'Surrogate' { 'SUBSTITUT_ISOLE' }
                    { $_ -in 'SpaceSeparator','LineSeparator','ParagraphSeparator' } { 'ESPACE_UNICODE' }
                }
            }
        }
        if ($nature) {
            [Console]::WriteLine(('NEON_A {0} {1} position={2} unicode=U+{3:X4} nature={4}' -f $Transport,$Etape,$position,$point,$nature))
            return
        }
    }
    [Console]::WriteLine('NEON_A ' + $Transport + ' ' + $Etape + ' AUCUN_CARACTERE_INTERDIT')
}

function Verifier-TransmissionPossible([string]$Transport, [string]$Valeur, [switch]$SaisieDejaDiagnostiquee) {
    $encodeur = [Text.UnicodeEncoding]::new($false,$false,$true)
    if ($Valeur.IndexOf([char]0) -ge 0) {
        if (-not $SaisieDejaDiagnostiquee) { Ecrire-Caractere $Transport 'SAISIE_MASQUEE' $Valeur }
        [Console]::WriteLine('NEON_A ' + $Transport + ' TRANSMISSION REFUSEE_NUL')
        exit 1
    }
    try { [void]$encodeur.GetByteCount($Valeur) }
    catch {
        if (-not $SaisieDejaDiagnostiquee) { Ecrire-Caractere $Transport 'SAISIE_MASQUEE' $Valeur }
        [Console]::WriteLine('NEON_A ' + $Transport + ' TRANSMISSION REFUSEE_UNICODE')
        exit 1
    }
}

try {
    $source = [System.IO.File]::ReadAllText($scriptNeon) -replace "`r`n", "`n"
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try { $hashSource = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($source))).Replace('-', '') }
    finally { $sha256.Dispose() }
    if ($hashSource -cne $empreinteScript -or (Get-FileHash -Algorithm SHA256 -LiteralPath $verrou).Hash -cne $empreinteVerrou) {
        throw 'Fichiers differents de la qualification'
    }
    $mode = if ($ComparerCollageDirect) { '--diagnostic-direct-local' }
        elseif ($QualificationConnectee) { '--recette-approuvee' }
        else { '--prevol-local' }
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
    $direct = Read-Host 'URI directe avec sslmode=verify-full et channel_binding=require (coller par clic droit depuis CMD)' -AsSecureString
    if ($null -eq $direct -or $direct.Length -eq 0) { throw 'Saisie incomplete' }

    $valeurDirecte = Lire-SaisieMasquee $direct
    if ($ComparerCollageDirect) {
        $phase = 'COMPARER_COLLAGE'
        Ecrire-Caractere 'DIRECT' 'SAISIE_MASQUEE' $valeurDirecte
        $recuperationAncienne = [pscredential]::new('direct', $direct).GetNetworkCredential().Password
        $memeRecuperation = [string]::Equals($valeurDirecte, $recuperationAncienne, [StringComparison]::Ordinal)
        [Console]::WriteLine('NEON_A DIRECT RECUPERATION_ANCIENNE ' + $(if ($memeRecuperation) { 'IDENTIQUE' } else { 'DIFFERENTE' }))
        if (-not $memeRecuperation) { Ecrire-Caractere 'DIRECT' 'RECUPERATION_ANCIENNE_CARACTERE' $recuperationAncienne }
        $recuperationAncienne = $null

        $clipboard = $null
        try { $clipboard = Get-Clipboard -Raw -Format Text -TextFormatType UnicodeText }
        catch { $clipboard = $null }
        if ($clipboard -is [string] -and $clipboard.Length -gt 0) {
            Ecrire-Caractere 'DIRECT' 'PRESSE_PAPIERS_CARACTERE' $clipboard
            $memeCollage = [string]::Equals($clipboard, $valeurDirecte, [StringComparison]::Ordinal)
            [Console]::WriteLine('NEON_A DIRECT PRESSE_PAPIERS ' + $(if ($memeCollage) { 'IDENTIQUE' } else { 'DIFFERENT' }))
        } else {
            [Console]::WriteLine('NEON_A DIRECT PRESSE_PAPIERS LECTURE_INDISPONIBLE')
        }
        $clipboard = $null
        Verifier-TransmissionPossible 'DIRECT' $valeurDirecte -SaisieDejaDiagnostiquee
        $octets = [Text.Encoding]::Unicode.GetBytes($valeurDirecte)
        $hmac = [Security.Cryptography.HMACSHA256]::new()
        try {
            $lancement.EnvironmentVariables['FR_RECETTE_DIAG_CLE'] = [Convert]::ToBase64String($hmac.Key)
            $lancement.EnvironmentVariables['FR_RECETTE_DIAG_PREUVE'] = [Convert]::ToBase64String($hmac.ComputeHash($octets))
        } finally {
            $hmac.Dispose()
            [Array]::Clear($octets,0,$octets.Length)
        }
    } else {
        $phase = 'SAISIE_POOLER'
        $pooler = Read-Host 'URI pooler avec sslmode=verify-full et channel_binding=require (coller par clic droit depuis CMD)' -AsSecureString
        if ($null -eq $pooler -or $pooler.Length -eq 0) { throw 'Saisie incomplete' }
        Verifier-TransmissionPossible 'DIRECT' $valeurDirecte
        $valeurPooler = Lire-SaisieMasquee $pooler
        Verifier-TransmissionPossible 'POOLER' $valeurPooler
        $lancement.EnvironmentVariables['FR_RECETTE_PG_POOLER'] = $valeurPooler
        $valeurPooler = $null
    }
    $phase = 'TRANSMETTRE_AU_PROCESSUS'
    $lancement.EnvironmentVariables['FR_RECETTE_PG_DIRECT'] = $valeurDirecte
    $valeurDirecte = $null
    $phase = 'DEMARRER_PROCESSUS'
    try { $enfant = [System.Diagnostics.Process]::Start($lancement) }
    finally {
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_DIRECT')
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_PG_POOLER')
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_DIAG_CLE')
        $lancement.EnvironmentVariables.Remove('FR_RECETTE_DIAG_PREUVE')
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
