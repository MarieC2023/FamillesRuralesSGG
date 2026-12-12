# Contrôle local en lecture seule. La sonde ne tire ni ne démarre d'image.
$ErrorActionPreference = 'Stop'
$frDocker = Get-Command docker.exe -ErrorAction Stop
$frVersion = & $frDocker.Source --context desktop-linux version --format '{{.Server.Os}} {{.Server.Version}}'
if ($LASTEXITCODE -ne 0 -or $frVersion -notmatch '^linux [0-9]') {
  throw 'Moteur Docker Desktop Linux indisponible'
}
Write-Output "Moteur local Docker Desktop : $frVersion"
$frImage = & $frDocker.Source --context desktop-linux image inspect postgres:18 --format '{{.Id}}'
if ($LASTEXITCODE -ne 0 -or $frImage -notmatch '^sha256:[0-9a-f]{64}$') {
  throw 'Image postgres:18 absente localement. Un téléchargement distinct serait nécessaire.'
}
Write-Output "Image locale postgres:18 vérifiée : $frImage"
