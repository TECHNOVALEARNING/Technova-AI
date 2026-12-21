# Imports PowerPoint templates into TechNova with a faithful preview (Windows + Microsoft PowerPoint).
#
#   powershell -ExecutionPolicy Bypass -File scripts/import-pptx-templates.ps1
#
# For every .pptx in templates-pptx/ (see templates-pptx/README.md):
#   1. PowerPoint itself opens the file and exports each visible slide as a picture — fonts, effects, pictures and
#      layout are exactly what PowerPoint shows (1600 px slides + 480 px thumbnails, JPG) — into
#      public/media/pptx-templates/<slug>/;
#   2. src/lib/pptx-templates.json is rewritten from templates-pptx/catalog.json (titles, descriptions, category,
#      credit) plus what the file says (slide count, slide size, fonts, size).
# Fonts used by a deck but missing on this computer are listed: install them first, or PowerPoint replaces them
# and the pictures are no longer faithful. Then upload the .pptx files: node scripts/upload-pptx-templates.mjs
param(
  [string]$Source = "templates-pptx",
  [string]$Out = "public/media/pptx-templates",
  [string]$Manifest = "src/lib/pptx-templates.json",
  [int]$Width = 1600,
  [int]$ThumbWidth = 480
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
function Resolve-Here([string]$p) { if ([IO.Path]::IsPathRooted($p)) { return $p } return (Join-Path $root $p) }
$Source = Resolve-Here $Source; $Out = Resolve-Here $Out; $Manifest = Resolve-Here $Manifest
if (-not (Test-Path $Source)) { throw "Dossier introuvable : $Source" }

function Get-Slug([string]$name) {
  $n = $name.Normalize([Text.NormalizationForm]::FormD)
  $n = -join ($n.ToCharArray() | Where-Object { [Globalization.CharUnicodeInfo]::GetUnicodeCategory($_) -ne [Globalization.UnicodeCategory]::NonSpacingMark })
  $n = ($n.ToLowerInvariant() -replace "[^a-z0-9]+", "-").Trim("-")
  if ($n.Length -gt 60) { $n = $n.Substring(0, 60).Trim("-") }
  return $n
}

$catalog = @()
$catalogFile = Join-Path $Source "catalog.json"
if (Test-Path $catalogFile) { $catalog = @(Get-Content $catalogFile -Raw -Encoding UTF8 | ConvertFrom-Json) }

Add-Type -AssemblyName System.Drawing
$installed = @{}
foreach ($f in (New-Object System.Drawing.Text.InstalledFontCollection).Families) { $installed[$f.Name.ToLowerInvariant()] = $true }

$files = @(Get-ChildItem -Path $Source -Filter *.pptx -File | Where-Object { -not $_.Name.StartsWith("~$") })
if ($files.Count -eq 0) { Write-Host "Aucun fichier .pptx dans $Source"; }

# Previews of decks no longer in templates-pptx/ are removed, so old and new templates never mix.
$keep = @($files | ForEach-Object {
  $f = $_
  $e = $catalog | Where-Object { $_.file -eq $f.Name } | Select-Object -First 1
  if ($e -and $e.slug) { [string]$e.slug } else { Get-Slug ([IO.Path]::GetFileNameWithoutExtension($f.Name)) }
})
if (Test-Path $Out) {
  Get-ChildItem $Out -Directory | Where-Object { $keep -notcontains $_.Name } | ForEach-Object {
    Remove-Item $_.FullName -Recurse -Force
    Write-Host "✗ aperçu retiré : $($_.Name)"
  }
}

$app = $null
$result = @()
$problems = @()
try {
  if ($files.Count -gt 0) { $app = New-Object -ComObject PowerPoint.Application }
  foreach ($file in $files) {
    $entry = $catalog | Where-Object { $_.file -eq $file.Name } | Select-Object -First 1
    $base = [IO.Path]::GetFileNameWithoutExtension($file.Name)
    $slug = if ($entry -and $entry.slug) { [string]$entry.slug } else { Get-Slug $base }
    Write-Host "→ $($file.Name)  ($slug)"
    # ReadOnly, untitled copy off, no window.
    $pres = $app.Presentations.Open($file.FullName, -1, 0, 0)
    try {
      $w = [double]$pres.PageSetup.SlideWidth; $h = [double]$pres.PageSetup.SlideHeight
      $dir = Join-Path $Out $slug
      if (Test-Path $dir) { Get-ChildItem $dir -Include *.jpg, *.webp -File -Recurse | Remove-Item -Force }
      New-Item -ItemType Directory -Force $dir | Out-Null
      $n = 0
      foreach ($slide in $pres.Slides) {
        if ($slide.SlideShowTransition.Hidden -eq -1) { continue }
        $n++
        $num = "{0:D2}" -f $n
        $slide.Export((Join-Path $dir "slide-$num.jpg"), "JPG", $Width, [int][math]::Round($Width * $h / $w))
        $slide.Export((Join-Path $dir "thumb-$num.jpg"), "JPG", $ThumbWidth, [int][math]::Round($ThumbWidth * $h / $w))
      }
      $fonts = @()
      foreach ($font in $pres.Fonts) { $fonts += [string]$font.Name }
      $fonts = @($fonts | Where-Object { $_ -and -not $_.StartsWith("+") } | Sort-Object -Unique)
      $missing = @($fonts | Where-Object { -not $installed.ContainsKey($_.ToLowerInvariant()) })
      if ($missing.Count -gt 0) { $problems += "$($file.Name) : police(s) absente(s) de cet ordinateur → $($missing -join ', ')" }
      $result += [ordered]@{
        slug = $slug
        fr = if ($entry -and $entry.fr) { [string]$entry.fr } else { $base }
        en = if ($entry -and $entry.en) { [string]$entry.en } elseif ($entry -and $entry.fr) { [string]$entry.fr } else { $base }
        descFr = if ($entry -and $entry.descFr) { [string]$entry.descFr } else { "" }
        descEn = if ($entry -and $entry.descEn) { [string]$entry.descEn } else { "" }
        category = if ($entry -and $entry.category) { [string]$entry.category } else { "Présentation" }
        slides = $n
        w = [math]::Round($w, 1)
        h = [math]::Round($h, 1)
        bytes = $file.Length
        fonts = $fonts
        credit = if ($entry -and $entry.credit) { [string]$entry.credit } else { "TechNova" }
      }
      Write-Host "   $n diapositives exportées, $([math]::Round($w))×$([math]::Round($h)) pt, polices : $($fonts -join ', ')"
    } finally { $pres.Close() }
  }
} finally {
  if ($app) { $app.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
}

# Keep the order of catalog.json, then the other files by name.
$ordered = @()
foreach ($c in $catalog) { $ordered += @($result | Where-Object { $_.slug -eq $(if ($c.slug) { $c.slug } else { Get-Slug ([IO.Path]::GetFileNameWithoutExtension($c.file)) }) }) }
$ordered += @($result | Where-Object { $ordered -notcontains $_ } | Sort-Object { $_.slug })
$json = if ($ordered.Count -eq 0) { "[]" } else { ConvertTo-Json -InputObject @($ordered) -Depth 5 }
[IO.File]::WriteAllText($Manifest, $json + "`n", (New-Object Text.UTF8Encoding($false)))
Write-Host "`n$($ordered.Count) modèle(s) écrit(s) dans $Manifest"
# PowerPoint only writes JPEG: convert to WebP (about 3× lighter) and drop the JPEGs.
& node (Join-Path $PSScriptRoot "compress-pptx-previews.mjs")
if ($LASTEXITCODE -ne 0) { Write-Warning "Conversion WebP échouée : lancez npm install puis node scripts/compress-pptx-previews.mjs" }
if ($problems.Count -gt 0) { Write-Warning ("Aperçus peut-être infidèles :`n" + ($problems -join "`n")) }
Write-Host "Ensuite : node --env-file=.env scripts/upload-pptx-templates.mjs (envoie les .pptx dans le stockage privé)."
