# Candidat synthétique, Docker Desktop local. Données conservées dans un volume nommé.
[CmdletBinding()]
param([switch]$Arreter, [switch]$InitialiserEquipe, [switch]$InstallerMaintenance, [switch]$RecetteExistante, [switch]$SecoursLectureSeule)

$ErrorActionPreference = 'Stop'
$conteneur = 'fr-candidat-commun-local'
$volume = 'fr-candidat-commun-pg18'
$port = '59002'
$image = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3'
$racine = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$phase = 'VERIFIER_DOCKER_LOCAL'
$variables = @('FR_PREPARATIONS_PG_PORT','FR_PG_AUDIT_LOCAL_FIXTURE','FR_PREPARATIONS_PG_FIXTURE','FR_CANDIDAT_INITIALISATION_EQUIPE')
$ancien = @{}

function Docker-Local {
    & docker.exe @args
    if ($LASTEXITCODE -ne 0) { throw 'DOCKER_LOCAL_REFUSE' }
}

function Sql-Local([string]$role, [string]$sql, [string]$base = 'neondb') {
    $sql | docker.exe exec -i $conteneur psql -X -v ON_ERROR_STOP=1 -At -U $role -d $base
    if ($LASTEXITCODE -ne 0) { throw 'SQL_LOCAL_REFUSE' }
}

function Amorcer-Candidat {
    $attestationFixture = "SET fr.neon_b_projet_atteste='odd-king-71032936';" + [Environment]::NewLine
    Sql-Local postgres "CREATE ROLE neondb_owner LOGIN CREATEROLE;" postgres | Out-Null
    Docker-Local exec $conteneur createdb -U postgres -O neondb_owner neondb | Out-Null
    $amorcage = [IO.File]::ReadAllText((Join-Path $racine 'db/propositions/neon-b-amorcage.sql'))
    Sql-Local neondb_owner ($attestationFixture + $amorcage) | Out-Null
    $migrations = @(
        '001_app_auth.sql', '002_app_auth_integrite.sql', '003_app_auth_securite.sql',
        '004_preparations_documentaires.sql', '005_codes_activation.sql',
        '006_preuve_reauthentification.sql', '007_alertes_techniques.sql', '008_parametres_maintenance.sql'
    )
    for ($i = 0; $i -lt $migrations.Count; $i++) {
        if ($i -eq 3) {
            $schemas = [IO.File]::ReadAllText((Join-Path $racine 'db/propositions/neon-b-schemas-qualification.sql'))
            Sql-Local neondb_owner ($attestationFixture + $schemas) | Out-Null
        }
        $migration = [IO.File]::ReadAllText((Join-Path $racine ('db/migrations/' + $migrations[$i])))
        Sql-Local fr_recette_migration $migration | Out-Null
    }
    Sql-Local postgres @'
BEGIN;
ALTER ROLE fr_recette_service PASSWORD 'fixture-commune-service';
ALTER ROLE fr_recette_preparation PASSWORD 'fixture-commune-service';
CREATE SCHEMA recette_locale AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA recette_locale FROM PUBLIC;
CREATE TABLE recette_locale.configuration (
  singleton boolean PRIMARY KEY CHECK (singleton),
  auth text NOT NULL,
  limites text NOT NULL,
  activation text NOT NULL
);
INSERT INTO recette_locale.configuration VALUES (true,
  encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
  encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
  encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'));
COMMIT;
'@ | Out-Null
}

try {
    foreach ($variable in $variables) { $ancien[$variable] = [Environment]::GetEnvironmentVariable($variable, 'Process') }
    if ($env:DOCKER_HOST) { throw 'HOTE_DOCKER_IMPOSE' }
    $contexte = @(Docker-Local context inspect | ConvertFrom-Json)
    if ($contexte.Count -ne 1 -or $contexte[0].Endpoints.docker.Host -notmatch '^npipe:/{4}\.\/pipe\/docker(?:DesktopLinuxEngine|_engine)$') {
        throw 'DOCKER_HORS_MACHINE'
    }
    $noms = @(Docker-Local container ls -a --format '{{.Names}}')
    $existe = $noms -ccontains $conteneur
    if ($existe) {
        $inspect = @(Docker-Local container inspect $conteneur | ConvertFrom-Json)[0]
        $liaison = @($inspect.HostConfig.PortBindings.'5432/tcp')
        $montage = @($inspect.Mounts | Where-Object { $_.Destination -eq '/var/lib/postgresql' })
        if ($inspect.Name -cne "/$conteneur" -or $inspect.Config.Labels.'fr.candidat.fixture' -cne 'persistante-v1' -or
            $inspect.Image -cne $image -or $liaison.Count -ne 1 -or $liaison[0].HostIp -cne '127.0.0.1' -or
            $liaison[0].HostPort -cne $port -or $montage.Count -ne 1 -or $montage[0].Type -cne 'volume' -or
            $montage[0].Name -cne $volume) { throw 'RESSOURCE_LOCALE_INATTENDUE' }
    }
    if (@(@($Arreter.IsPresent, $InitialiserEquipe.IsPresent, $InstallerMaintenance.IsPresent) | Where-Object { $_ }).Count -gt 1) { throw 'OPERATION_AMBIGUE' }
    if (($InitialiserEquipe -or $InstallerMaintenance) -and -not $existe) { throw 'CONTENEUR_PERSISTANT_INEXISTANT' }
    if ($SecoursLectureSeule -and -not $RecetteExistante) { throw 'SECOURS_SUR_RECETTE_EXISTANTE_REQUIS' }
    if ($RecetteExistante -and (-not $existe -or $Arreter -or $InitialiserEquipe -or $InstallerMaintenance)) { throw 'RECETTE_EXISTANTE_REQUISE' }
    $phase = 'VERIFIER_PORT_WEB'
    $socket = [Net.Sockets.TcpClient]::new()
    $portOccupe = $false
    try { $socket.Connect('127.0.0.1', 4188); $portOccupe = $true }
    catch [Net.Sockets.SocketException] {}
    finally { $socket.Dispose() }
    if ($portOccupe) {
        [Console]::Error.WriteLine('CANDIDAT LOCAL PORT_WEB_OCCUPE FERMER_LE_SERVEUR_AVANT_DE_RELANCER')
        exit 1
    }
    if ($Arreter) {
        if ($existe -and $inspect.State.Running) { Docker-Local stop $conteneur | Out-Null }
        'CANDIDAT BASE ARRETEE DONNEES_CONSERVEES'
        exit 0
    }

    $phase = 'DEMARRER_BASE'
    if ($existe) {
        if (-not $inspect.State.Running) { Docker-Local start $conteneur | Out-Null }
    } else {
        $volumes = @(Docker-Local volume ls --format '{{.Name}}')
        if ($volumes -ccontains $volume) { throw 'VOLUME_EXISTANT_SANS_CONTENEUR' }
        Docker-Local run --detach --pull=never --name $conteneur --label fr.candidat.fixture=persistante-v1 `
            --publish "127.0.0.1:${port}:5432" --mount "type=volume,source=$volume,target=/var/lib/postgresql" `
            -e POSTGRES_PASSWORD=fixture-commune-admin $image | Out-Null
    }
    $pret = $false
    for ($tentative = 0; $tentative -lt 30 -and -not $pret; $tentative++) {
        & docker.exe exec $conteneur pg_isready -q -h 127.0.0.1 -U postgres
        $pret = $LASTEXITCODE -eq 0
        if (-not $pret) { Start-Sleep -Seconds 1 }
    }
    if (-not $pret) { throw 'POSTGRES_LOCAL_INDISPONIBLE' }

    $phase = 'VERIFIER_SCHEMA'
    if (-not $existe) { Amorcer-Candidat }
    $basePrete = Sql-Local postgres "SELECT EXISTS(SELECT 1 FROM recette_locale.configuration WHERE singleton);"
    if ($basePrete -cne 't') { throw 'INITIALISATION_LOCALE_INCOMPLETE' }

    if ($InstallerMaintenance) {
        $phase = 'INSTALLER_MIGRATION_MAINTENANCE'
        $etat = Sql-Local postgres "SELECT (to_regclass('app_auth.parametres_maintenance') IS NOT NULL)::int + (to_regclass('app_auth.controles_maintenance') IS NOT NULL)::int;"
        if ($etat -ceq '0') {
            Sql-Local fr_recette_migration ([IO.File]::ReadAllText((Join-Path $racine 'db/migrations/008_parametres_maintenance.sql'))) | Out-Null
            'MAINTENANCE_MIGRATION_APPLIQUEE'
        } elseif ($etat -ceq '2') { 'MAINTENANCE_MIGRATION_DEJA_APPLIQUEE' }
        else { throw 'SCHEMA_MAINTENANCE_PARTIEL' }
        exit 0
    }

    if ($InitialiserEquipe) {
        $phase = 'INITIALISER_EQUIPE_HISTORIQUE'
        $env:FR_PREPARATIONS_PG_PORT = $port
        $env:FR_PG_AUDIT_LOCAL_FIXTURE = 'fixture-commune-admin'
        $env:FR_CANDIDAT_INITIALISATION_EQUIPE = 'operateur-local'
        & node.exe (Join-Path $PSScriptRoot 'servir-candidat-persistant.mjs') --initialiser-equipe
        exit $LASTEXITCODE
    }

    if ($RecetteExistante) {
        $phase = 'VERIFIER_MIGRATIONS_EXISTANTES'
        $prevol = [IO.File]::ReadAllText((Join-Path $racine 'db/controles/recette-compatible-consolidee.sql'))
        if ((Sql-Local postgres $prevol) -cne 't') { throw 'SCHEMA_RECETTE_INCOMPATIBLE' }
    }

    $phase = 'COMPILER_ET_SERVIR_CANDIDAT'
    Push-Location $racine
    try {
        $env:FR_PREPARATIONS_PG_PORT = $port
        $env:FR_PG_AUDIT_LOCAL_FIXTURE = 'fixture-commune-admin'
        $env:FR_PREPARATIONS_PG_FIXTURE = 'fixture-commune-service'
        $frMode = @()
        if ($SecoursLectureSeule) { $frMode = @('--secours-public') }
        elseif ($RecetteExistante) { $frMode = @('--recette-existante') }
        & node.exe (Join-Path $PSScriptRoot 'servir-candidat-persistant.mjs') @frMode
        if ($LASTEXITCODE -ne 0) { throw 'SERVEUR_LOCAL_REFUSE' }
    } finally { Pop-Location }
} catch {
    [Console]::Error.WriteLine('CANDIDAT LOCAL ' + $phase + ' ARRET_CONTROLE')
    exit 1
} finally {
    foreach ($variable in $ancien.Keys) { [Environment]::SetEnvironmentVariable($variable, $ancien[$variable], 'Process') }
}
