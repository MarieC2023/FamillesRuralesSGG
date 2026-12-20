param([switch]$AuthStricte)

$ErrorActionPreference = 'Stop'
$env:GIT_NO_LAZY_FETCH = '1'
if ((git branch --show-current) -cne 'feature/candidat-consolide-local') { throw 'Branche du candidat requise' }
$frSecours = 'c4cc8a228c5df61e11304579d5bdcdd82cddc63c'
$frDepot = (Get-Location).Path
$frRacine = Join-Path $env:TEMP ('fr-source-secours-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frRacine | Out-Null
$frArchive = Join-Path $frRacine 'secours.tar'
git archive --format=tar --output=$frArchive $frSecours
if ($LASTEXITCODE -ne 0) { throw 'Archive Git de secours indisponible' }
tar.exe -xf $frArchive -C $frRacine
if ($LASTEXITCODE -ne 0) { throw 'Extraction impossible' }
New-Item -ItemType Junction -Path (Join-Path $frRacine 'node_modules') -Target (Join-Path $frDepot 'node_modules') | Out-Null
foreach ($frModule in @('server/documents/montage.js', 'server/auth/http.js')) {
  $frAttendu = git rev-parse ("${frSecours}:" + $frModule)
  $frCalcule = git hash-object (Join-Path $frRacine $frModule)
  if ($frCalcule -cne $frAttendu) { throw 'Octets de secours différents du commit épinglé' }
}
$env:FR_SOURCE_SECOURS_BACKEND = $frRacine
Write-Output "Backend de secours $frSecours, archive locale $frRacine"
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
$frImage = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte Docker non local' }
$frNom = 'fr-retour-backend-' + [guid]::NewGuid().ToString('N').Substring(0,12)
$frAdmin = [guid]::NewGuid().ToString('N')
$env:POSTGRES_PASSWORD = $frAdmin
$frId = docker run --detach --rm --pull=never --name $frNom --label 'fr.fixture=retour-backend-jetable' --publish '127.0.0.1::5432' --tmpfs '/var/lib/postgresql:rw,size=512m' --env POSTGRES_PASSWORD $frImage
if ($LASTEXITCODE -ne 0) { throw 'Échec de création de la fixture' }
$frInspect = @(docker inspect $frId | ConvertFrom-Json)[0]
if ($frInspect.Name.TrimStart('/') -cne $frNom -or $frInspect.Config.Labels.'fr.fixture' -cne 'retour-backend-jetable' -or $frInspect.Image -cne $frImage -or $frInspect.HostConfig.Tmpfs.'/var/lib/postgresql' -cne 'rw,size=512m') { throw 'Identité inattendue' }
try {
$frService = [guid]::NewGuid().ToString('N')
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$frLien = docker port $frId 5432/tcp
if ($frLien -notmatch '^127\.0\.0\.1:(\d+)$' -or $Matches[1] -eq '59002') { throw 'Liaison PostgreSQL inattendue' }
$env:FR_PREPARATIONS_PG_PORT = $Matches[1]
$env:FR_PG_AUDIT_LOCAL_FIXTURE = $frAdmin
$env:FR_PREPARATIONS_PG_FIXTURE = $frService
$frPret = $false
for ($frEssai = 0; $frEssai -lt 30 -and -not $frPret; $frEssai++) {
  docker exec $frId pg_isready -q -h 127.0.0.1 -U postgres
  $frPret = $LASTEXITCODE -eq 0
  if (-not $frPret) { Start-Sleep -Seconds 1 }
}
if (-not $frPret) { throw 'PostgreSQL jetable indisponible' }
function SqlCloture([string]$frRole, [string]$frSql, [string]$frBase = 'neondb') {
  $frSql | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U $frRole -d $frBase | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Échec SQL sur la fixture jetable' }
}
SqlCloture postgres 'CREATE ROLE neondb_owner LOGIN CREATEROLE;' postgres
docker exec $frId createdb -U postgres -O neondb_owner neondb
if ($LASTEXITCODE -ne 0) { throw 'Base jetable non créée' }
$frAttestation = "SET fr.neon_b_projet_atteste='odd-king-71032936';" + [Environment]::NewLine
SqlCloture neondb_owner ($frAttestation + (Get-Content -Raw -LiteralPath 'db/propositions/neon-b-amorcage.sql'))
$frMigrations = @('001_app_auth.sql','002_app_auth_integrite.sql','003_app_auth_securite.sql','004_preparations_documentaires.sql','005_codes_activation.sql','006_preuve_reauthentification.sql','007_alertes_techniques.sql')
foreach ($frMigration in $frMigrations) {
  if ($frMigration -eq '004_preparations_documentaires.sql') {
    SqlCloture neondb_owner ($frAttestation + (Get-Content -Raw -LiteralPath 'db/propositions/neon-b-schemas-qualification.sql'))
  }
  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath ("db/migrations/" + $frMigration))
}
SqlCloture postgres "ALTER ROLE fr_recette_service PASSWORD '$frService'; ALTER ROLE fr_recette_preparation PASSWORD '$frService'; ALTER ROLE fr_recette_alertes PASSWORD '$frService'; CREATE SCHEMA recette_locale AUTHORIZATION postgres; CREATE SCHEMA secours_backend_jetable AUTHORIZATION postgres; REVOKE ALL ON SCHEMA recette_locale FROM PUBLIC;"
$env:FR_FIXTURE_RETOUR_BACKEND = 'postgres-jetable-verifie'
Write-Output "Conteneur jetable $frNom $frId, liaison $frLien"
SqlCloture postgres (Get-Content -Raw -LiteralPath 'db/propositions/gel-preview.sql')
node --test --test-concurrency=1 tests/integration/verification-retour-backend-postgres.mjs tests/integration/verification-gel-preview-postgres.mjs
if ($LASTEXITCODE -ne 0) { throw 'Test de retour arrière en échec' }

docker exec $frId pg_dump -U postgres -d neondb -Fc --file=/var/lib/postgresql/retour-backend.dump
if ($LASTEXITCODE -ne 0) { throw 'Échec de la copie logique' }
docker exec $frId createdb -U postgres neondb_secours_copie
if ($LASTEXITCODE -ne 0) { throw 'Échec de création de la cible jetable' }
docker exec $frId pg_restore --exit-on-error --single-transaction -U postgres -d neondb_secours_copie /var/lib/postgresql/retour-backend.dump
if ($LASTEXITCODE -ne 0) { throw 'Restauration logique en échec' }

$frPreuve = @"
SELECT 'catalogue', md5(jsonb_agg(to_jsonb(c) ORDER BY revision)::text) FROM recette_locale.catalogue c
UNION ALL SELECT 'objets', md5(jsonb_agg(to_jsonb(f) ORDER BY chemin)::text) FROM recette_locale.fichier f
UNION ALL SELECT 'comptes', md5(jsonb_agg(to_jsonb(u) ORDER BY id)::text) FROM app_auth."user" u
UNION ALL SELECT 'profils', md5(jsonb_agg(to_jsonb(p) ORDER BY user_id)::text) FROM app_auth.profil_securite p
UNION ALL SELECT 'sessions', md5(jsonb_agg(to_jsonb(s) ORDER BY id)::text) FROM app_auth.session s
UNION ALL SELECT 'journal', md5(jsonb_agg(to_jsonb(j) ORDER BY id)::text) FROM app_auth.journal_securite j
UNION ALL SELECT 'permissions', concat(has_schema_privilege('fr_recette_service', 'app_auth', 'USAGE')::text, ':', has_table_privilege('fr_recette_service', 'app_auth.session','SELECT')::text, ':', has_schema_privilege('fr_recette_preparation', 'app_auth', 'USAGE')::text, ':', has_table_privilege('fr_recette_preparation','app_auth.session','SELECT')::text)
ORDER BY 1;
"@
$frAvant = @($frPreuve | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb)
if ($LASTEXITCODE -ne 0) { throw 'Échec lecture de la source jetable' }
$frApres = @($frPreuve | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb_secours_copie)
if ($LASTEXITCODE -ne 0 -or $frAvant.Count -ne 7 -or (Compare-Object $frAvant $frApres)) { throw 'Copie incohérente' }
if ($frApres -cnotcontains 'permissions|true:true:false:false') { throw 'Cloisonnement des rôles inattendu' }
Write-Output 'Restauration locale cohérente : catalogue, objets, comptes, profils, sessions, journal et cloisonnement de la table de sessions.'
node --test tests/integration/verification-alertes-techniques-postgres.mjs
$frCode = $LASTEXITCODE
if ($frCode -eq 0 -and $AuthStricte) {
  $frOpenSsl = 'C:/Program Files/Git/usr/bin/openssl.exe'
  if (-not (Test-Path -LiteralPath $frOpenSsl -PathType Leaf)) { throw 'OpenSSL local absent' }
  $frCert = Join-Path $frRacine 'fixture-auth-preview.crt'
  $frCle = Join-Path $frRacine 'fixture-auth-preview.key'
  node -e "const [exe,...args]=process.argv.slice(1); process.exitCode=require('node:child_process').spawnSync(exe,args,{stdio:'ignore'}).status ?? 1" $frOpenSsl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout $frCle -out $frCert
  if ($LASTEXITCODE -ne 0) { throw 'Certificat jetable indisponible' }
  Get-Content -Raw -LiteralPath $frCert | docker exec -i --user postgres $frId sh -c 'umask 077; cat > /var/lib/postgresql/fixture-preview.crt'
  if ($LASTEXITCODE -ne 0) { throw 'Copie certificat en échec' }
  Get-Content -Raw -LiteralPath $frCle | docker exec -i --user postgres $frId sh -c 'umask 077; cat > /var/lib/postgresql/fixture-preview.key'
  if ($LASTEXITCODE -ne 0) { throw 'Copie clé synthétique en échec' }
  SqlCloture postgres "ALTER SYSTEM SET ssl_cert_file = '/var/lib/postgresql/fixture-preview.crt';"
  SqlCloture postgres "ALTER SYSTEM SET ssl_key_file = '/var/lib/postgresql/fixture-preview.key';"
  SqlCloture postgres "ALTER SYSTEM SET ssl = on;"
  SqlCloture postgres "SELECT pg_reload_conf();"
  $frTls = $false
  for ($frEssaiTls = 0; $frEssaiTls -lt 10 -and -not $frTls; $frEssaiTls++) {
    $frTls = (docker exec $frId psql -X -At -U postgres -d neondb -c 'SHOW ssl') -eq 'on'
    if (-not $frTls) { Start-Sleep -Seconds 1 }
  }
  if (-not $frTls) { throw 'TLS absent sur la fixture' }
  $env:FR_CERTIFICAT_AUTH_LOCAL = $frCert
  node --test tests/integration/verification-auth-preview-postgres.mjs
  $frCode = $LASTEXITCODE
}
} finally {
  if ($AuthStricte -and $frCle -and (Split-Path -Parent $frCle) -ceq $frRacine -and
      (Split-Path -Leaf $frCle) -ceq 'fixture-auth-preview.key' -and (Test-Path -LiteralPath $frCle -PathType Leaf)) {
    Remove-Item -LiteralPath $frCle
  }
  if ((@(docker inspect $frId | ConvertFrom-Json)[0]).Config.Labels.'fr.fixture' -ceq 'retour-backend-jetable') {
    docker stop --time 2 $frId | Out-Null
  }
}
exit $frCode
