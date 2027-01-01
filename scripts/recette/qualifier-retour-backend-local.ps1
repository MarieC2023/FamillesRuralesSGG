param([switch]$AuthStricte, [switch]$IntegrationEquipe, [switch]$BancIsole, [switch]$Permissions, [switch]$ConserverConteneur, [string]$RevisionQualification, [switch]$LivraisonIntegree)

$ErrorActionPreference = 'Stop'
if ($Permissions -and (-not $BancIsole -or -not $IntegrationEquipe)) { throw 'Les permissions exigent le banc isole equipe' }
$env:GIT_NO_LAZY_FETCH = '1'
$frQualificationDistante = $false
$frLivraisonConsolidee = $false
if ($LivraisonIntegree -and (-not $BancIsole -or -not $ConserverConteneur -or -not $RevisionQualification)) { throw 'Banc isole, revision et conservation requis' }
if ($RevisionQualification -and -not $BancIsole) { throw 'La revision de qualification exige le banc isole' }
if ($BancIsole) {
  $frRacineGit = (git rev-parse --show-toplevel).Replace('\','/')
  $frQualificationDistante = $frRacineGit -ceq 'D:/Marie/FamillesRurales-qualification-distante-20261222'
  $frLivraisonConsolidee = $frRacineGit -ceq 'D:/Marie/FamillesRurales-livraison-consolidee-20261228'
  if ($LivraisonIntegree -and ($frRacineGit -cne 'D:/Marie/FamillesRurales-finalisation-integree-20261229' -or
      (git branch --show-current) -cne 'feature/finalisation-integree-20261229' -or
      $RevisionQualification -cnotmatch '^[a-f0-9]{40}$' -or
      (git rev-parse HEAD) -cne $RevisionQualification -or (git status --porcelain))) {
    throw 'Etat exact du candidat integre requis'
  }
  if ($RevisionQualification -and -not ($frQualificationDistante -or $frLivraisonConsolidee -or $LivraisonIntegree)) { throw 'Revision reservee aux worktrees de qualification' }
  if ($frLivraisonConsolidee) {
    if ((git branch --show-current) -cne 'feature/livraison-consolidee-20261228' -or
        $RevisionQualification -cnotmatch '^[a-f0-9]{40}$' -or
        (git rev-parse HEAD) -cne $RevisionQualification -or (git status --porcelain)) {
      throw 'Etat exact du candidat consolide requis'
    }
    git merge-base --is-ancestor 4cb93022f119f0fb50a4aafde005ddec68c908d4 HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Socle consolide introuvable' }
  }
  if ($frQualificationDistante) {
    if ((git branch --show-current) -cne 'feature/qualification-distante-20261222' -or
        $RevisionQualification -cnotmatch '^[a-f0-9]{40}$' -or
        (git rev-parse HEAD) -cne $RevisionQualification -or (git status --porcelain)) {
      throw 'Etat exact du candidat distant requis'
    }
    git merge-base --is-ancestor 73ca226b693a9749aa1f8de50fd0e8b144f0c699 HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Amorcage de qualification introuvable' }
  }
  if ($frQualificationDistante -or $frLivraisonConsolidee -or $LivraisonIntegree -or $frRacineGit -ceq 'D:/Marie/FamillesRurales-livraison-locale') {
    if (-not ($frQualificationDistante -or $frLivraisonConsolidee -or $LivraisonIntegree) -and (git branch --show-current) -cne 'feature/livraison-locale') { throw 'Branche de livraison inattendue' }
    git merge-base --is-ancestor 30a9b7af194e0836000c8264c31cf1fce6f0e444 HEAD
    if ($LASTEXITCODE -ne 0) { throw 'La livraison doit conserver le socle qualifie' }
    if (-not $ConserverConteneur) { throw 'Le banc de livraison exige la conservation du conteneur' }
  } elseif ($frRacineGit -cnotin @('D:/Marie/FamillesRurales-reprise-technique-isolee', 'D:/Marie/FamillesRurales-corrections-recette-isolee', 'D:/Marie/FamillesRurales-refonte-benevoles-isolee', 'D:/Marie/FamillesRurales-derniers-correctifs-isolee', 'D:/Marie/FamillesRurales-equipe-ergonomie-isolee') -or
      (git rev-parse HEAD) -cne '30a9b7af194e0836000c8264c31cf1fce6f0e444' -or (git branch --show-current)) { throw 'Snapshot isole inattendu' }
} elseif ((git branch --show-current) -cne 'feature/candidat-consolide-local') { throw 'Branche du candidat requise' }
$frSecours = 'c4cc8a228c5df61e11304579d5bdcdd82cddc63c'
$frTempQualification = node --input-type=module -e "import { racineTemporaireQualification } from './scripts/recette/qualification-temporaire.mjs'; console.log(racineTemporaireQualification())"
if ($LASTEXITCODE -ne 0 -or -not $frTempQualification -or $frTempQualification.Count -ne 1) { throw 'Dossier temporaire de qualification indisponible' }
$env:TEMP = $frTempQualification
$env:TMP = $frTempQualification
$env:TMPDIR = $frTempQualification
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
if ($IntegrationEquipe) {
  $env:FR_CHROME_LOCAL = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  $env:FR_FIREFOX_LOCAL = 'C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
  foreach ($frNavigateur in @($env:FR_CHROME_LOCAL, $env:FR_FIREFOX_LOCAL)) {
    if (-not (Test-Path -LiteralPath $frNavigateur -PathType Leaf)) { throw 'Navigateur local absent' }
  }
  $env:FR_CANDIDAT_DIST = Join-Path $frRacine 'dist-connecte'
  @'
import { compilerStatiquePreview } from './scripts/recette/marquer-preview.mjs'
await compilerStatiquePreview({configLoader:'runner', logLevel:'error', outDir:process.env.FR_CANDIDAT_DIST})
'@ | node --input-type=module
  if ($LASTEXITCODE -ne 0) { throw 'Build de la fixture connectee en echec' }
  node scripts/recette/verifier-build.mjs $env:FR_CANDIDAT_DIST --preview
  if ($LASTEXITCODE -ne 0) { throw 'Artefact statique de la fixture incorrect' }
}
$env:FR_SOURCE_SECOURS_BACKEND = $frRacine
Write-Output "Backend de secours $frSecours, archive locale $frRacine"
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
$frImage = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte Docker non local' }
$frNom = 'fr-retour-backend-' + [guid]::NewGuid().ToString('N').Substring(0,12)
$frAdmin = [guid]::NewGuid().ToString('N')
$env:POSTGRES_PASSWORD = $frAdmin
$frCycle = @()
if (-not $ConserverConteneur) { $frCycle = @('--rm') }
$frId = docker run --detach @frCycle --pull=never --name $frNom --label 'fr.fixture=retour-backend-jetable' --publish '127.0.0.1::5432' --tmpfs '/var/lib/postgresql:rw,size=512m' --env POSTGRES_PASSWORD $frImage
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
if ($LivraisonIntegree) {
  foreach ($frMigration in (Get-ChildItem -LiteralPath 'db/migrations' -Filter '0*.sql' | Where-Object Name -Match '^(008|009|010|011)_' | Sort-Object Name)) {
    SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath $frMigration.FullName)
  }
  SqlCloture postgres "ALTER DATABASE neondb SET peri.fixture_livraison='jetable-20261229';"
  # Le proprietaire cree le nouveau schema. Aucun CREATE DATABASE/SCHEMA au service.
  SqlCloture neondb_owner (Get-Content -Raw -LiteralPath 'db/propositions/admission-pdf-livraison.sql')
  node --test --test-concurrency=1 tests/integration/verification-livraison-postgres.mjs
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker exec $frId pg_dump -U postgres -d neondb -Fc --schema-only -n app_auth --file=/var/lib/postgresql/fixture-schema.dump
  if ($LASTEXITCODE -ne 0) { throw 'Schema portable de fixture indisponible' }
  docker exec $frId pg_dump -U postgres -d neondb -Fc --data-only -t app_auth.user -t app_auth.account -t app_auth.profil_securite --file=/var/lib/postgresql/fixture-comptes.dump
  if ($LASTEXITCODE -ne 0) { throw 'Archive portable de fixture indisponible' }
  docker exec $frId createdb -U postgres peri_fixture_copie
  if ($LASTEXITCODE -ne 0) { throw 'Base vierge de restauration indisponible' }
  foreach ($frDump in @('fixture-schema.dump','fixture-comptes.dump')) {
    docker exec $frId pg_restore --exit-on-error --single-transaction --no-owner --no-acl -U postgres -d peri_fixture_copie "/var/lib/postgresql/$frDump"
    if ($LASTEXITCODE -ne 0) { throw 'Restauration de la fixture en echec' }
  }
  $frInvariant = 'SELECT (SELECT count(*) FROM app_auth."user") = 1 AND (SELECT count(*) FROM app_auth.account WHERE "providerId" = ''credential'') = 1 AND (SELECT count(*) FROM app_auth.profil_securite WHERE role_metier = ''SUPER_ADMIN'' AND enrollement_requis) = 1 AND NOT EXISTS (SELECT FROM app_auth.session);'
  $frEtat = $frInvariant | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d peri_fixture_copie
  if ($LASTEXITCODE -ne 0 -or $frEtat -cne 't') { throw 'Invariants de restauration non attestes' }
  Write-Output 'Fixture portable restauree : un Admin+ en enrollement, aucun jeton de session'
  exit 0
}
if ($IntegrationEquipe) {
  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath 'db/migrations/008_parametres_maintenance.sql')
  node --test --test-concurrency=1 tests/integration/verification-equipe-maintenance-postgres.mjs tests/integration/verification-gel-preview-postgres.mjs
} else {
  node --test --test-concurrency=1 tests/integration/verification-retour-backend-postgres.mjs tests/integration/verification-gel-preview-postgres.mjs
}
if ($LASTEXITCODE -ne 0) { throw 'Test de retour arrière en échec' }

if ($Permissions) {
  $frCompatibilite = Get-Content -Raw -LiteralPath 'db/controles/recette-compatible-consolidee.sql'
  function EtatCandidatJetable {
    $frEtat = $frCompatibilite | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb
    if ($LASTEXITCODE -ne 0) { throw 'Contrôle de compatibilité illisible' }
    $frEtat
  }
  if ((EtatCandidatJetable) -cne 'f') { throw '008 seul ne doit pas autoriser le nouveau serveur' }
  docker exec $frId pg_dump -U postgres -d neondb -Fc --file=/var/lib/postgresql/avant-permissions.dump
  if ($LASTEXITCODE -ne 0) { throw 'Sauvegarde pré-migration en échec' }
  docker exec $frId pg_restore --list /var/lib/postgresql/avant-permissions.dump | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Table des matières de la sauvegarde illisible' }
  docker exec $frId createdb -U postgres neondb_avant_permissions
  if ($LASTEXITCODE -ne 0) { throw 'Base jetable avant migration indisponible' }
  docker exec $frId pg_restore --exit-on-error --single-transaction -U postgres -d neondb_avant_permissions /var/lib/postgresql/avant-permissions.dump
  if ($LASTEXITCODE -ne 0) { throw 'Restauration pré-migration en échec' }

  $frEmpreinteAvant = @'
SELECT 'comptes', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY id)::text, '[]'), 'UTF8')) FROM app_auth."user" t
UNION ALL SELECT 'profils', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY user_id)::text, '[]'), 'UTF8')) FROM app_auth.profil_securite t
UNION ALL SELECT 'totp', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY id)::text, '[]'), 'UTF8')) FROM app_auth."twoFactor" t
UNION ALL SELECT 'sessions', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY id)::text, '[]'), 'UTF8')) FROM app_auth.session t
UNION ALL SELECT 'configuration', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t))::text, '[]'), 'UTF8')) FROM app_auth.parametres_maintenance t
UNION ALL SELECT 'catalogue', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY revision)::text, '[]'), 'UTF8')) FROM recette_locale.catalogue t
UNION ALL SELECT 'objets', sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY chemin)::text, '[]'), 'UTF8')) FROM recette_locale.fichier t;
'@
  $frSourceAvant = @($frEmpreinteAvant | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb)
  if ($LASTEXITCODE -ne 0) { throw 'Comparaison de la source pré-migration en échec' }
  $frCopieAvant = @($frEmpreinteAvant | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb_avant_permissions)
  if ($LASTEXITCODE -ne 0 -or $frSourceAvant.Count -ne 7 -or (Compare-Object $frSourceAvant $frCopieAvant)) { throw 'Restauration pré-migration incohérente' }
  'Restauration avant migration vérifiée : sept comparaisons entre la source et la copie.'

  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath 'db/migrations/009_espaces_gestion.sql')
  if ((EtatCandidatJetable) -cne 'f') { throw '009 seul ne doit pas autoriser le nouveau serveur' }
  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath 'db/migrations/010_permission_benevoles.sql')
  if ((EtatCandidatJetable) -cne 't') { throw 'Le schéma 008 + 009 + 010 doit autoriser le nouveau serveur' }
  'Compatibilité SQL contrôlée avant 009, entre 009 et 010 et après 010.'
  node --test --test-concurrency=1 tests/integration/verification-permissions-postgres.mjs tests/integration/verification-benevoles-postgres.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Qualification locale des permissions en echec' }
}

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
if ($IntegrationEquipe) {
  $frPreuve = $frPreuve.Replace("ORDER BY 1;", @'
UNION ALL SELECT 'maintenance_parametres', md5(jsonb_agg(to_jsonb(p))::text) FROM app_auth.parametres_maintenance p
UNION ALL SELECT 'maintenance_controles', md5(jsonb_agg(to_jsonb(c))::text) FROM app_auth.controles_maintenance c
ORDER BY 1;
'@)
}
if ($Permissions) {
  $frPreuve = $frPreuve.Replace("ORDER BY 1;", @'
UNION ALL SELECT 'preuves_sessions', md5(jsonb_agg(to_jsonb(p) ORDER BY session_id)::text) FROM app_auth.preuve_session p
UNION ALL SELECT 'facteurs_totp', md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM app_auth."twoFactor" t
ORDER BY 1;
'@)
}
$frAvant = @($frPreuve | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb)
if ($LASTEXITCODE -ne 0) { throw 'Échec lecture de la source jetable' }
$frApres = @($frPreuve | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb_secours_copie)
if ($LASTEXITCODE -ne 0 -or $frAvant.Count -ne $(if ($Permissions) { 11 } elseif ($IntegrationEquipe) { 9 } else { 7 }) -or (Compare-Object $frAvant $frApres)) { throw 'Copie incohérente' }
if ($frApres -cnotcontains 'permissions|true:true:false:false') { throw 'Cloisonnement des rôles inattendu' }
Write-Output 'Restauration locale cohérente : catalogue, objets, comptes, profils, sessions, journal et cloisonnement de la table de sessions.'
node --test tests/integration/verification-alertes-techniques-postgres.mjs
$frCode = $LASTEXITCODE
if ($frCode -eq 0 -and $BancIsole -and ($frQualificationDistante -or $frLivraisonConsolidee -or (git branch --show-current) -ceq 'feature/livraison-locale')) {
  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath 'db/migrations/011_politique_alertes.sql')
  node --test tests/integration/verification-politique-alertes-postgres.mjs
  $frCode = $LASTEXITCODE
}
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
