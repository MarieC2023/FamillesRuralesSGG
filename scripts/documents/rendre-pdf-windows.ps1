param(
  [Parameter(Mandatory=$true)][string]$Fichier,
  [Parameter(Mandatory=$true)][string]$Dossier,
  [Parameter(Mandatory=$true)][int]$PagesMax,
  [Parameter(Mandatory=$true)][int]$PixelsMax
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapEncoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]

$operations = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Length -eq 1
}
$resultat = ($operations | Where-Object {
  $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
$action = ($operations | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]

function Attendre-Resultat($Operation, [Type]$Type) {
  $tache = $resultat.MakeGenericMethod($Type).Invoke($null, @($Operation))
  return $tache.GetAwaiter().GetResult()
}

$fichierPdf = Attendre-Resultat ([Windows.Storage.StorageFile]::GetFileFromPathAsync($Fichier)) ([Windows.Storage.StorageFile])
$pdf = Attendre-Resultat ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($fichierPdf)) ([Windows.Data.Pdf.PdfDocument])
if ($pdf.IsPasswordProtected -or $pdf.PageCount -lt 1 -or $pdf.PageCount -gt $PagesMax) {
  throw 'PDF_HORS_LIMITES'
}
$total = 0
for ($index=0; $index -lt $pdf.PageCount; $index++) {
  $page = $pdf.GetPage($index)
  $memoire = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  try {
    $largeur = [Math]::Ceiling($page.Size.Width * 2)
    $hauteur = [Math]::Ceiling($page.Size.Height * 2)
    $total += $largeur * $hauteur
    if ($total -gt $PixelsMax -or $largeur -lt 1 -or $hauteur -lt 1 -or $largeur -gt 6000 -or $hauteur -gt 6000) {
      throw 'DIMENSIONS_HORS_LIMITES'
    }
    $options = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    $options.DestinationWidth = [uint32]$largeur
    $options.DestinationHeight = [uint32]$hauteur
    $options.BitmapEncoderId = [Windows.Graphics.Imaging.BitmapEncoder]::PngEncoderId
    $tache = $action.Invoke($null, @($page.RenderToStreamAsync($memoire, $options)))
    $null = $tache.GetAwaiter().GetResult()
    if ($memoire.Size -gt 8MB) { throw 'PAGE_TROP_VOLUMINEUSE' }
    $memoire.Seek(0)
    $lecture = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($memoire)
    $sortie = [System.IO.File]::Open((Join-Path $Dossier ('page-' + ($index + 1) + '.png')), [System.IO.FileMode]::CreateNew)
    try { $lecture.CopyTo($sortie) } finally { $sortie.Dispose(); $lecture.Dispose() }
  } finally { $memoire.Dispose(); $page.Dispose() }
}
$processus = Get-Process -Id $PID
[PSCustomObject]@{ pages = $pdf.PageCount; picOctets = $processus.PeakWorkingSet64 } | ConvertTo-Json -Compress
