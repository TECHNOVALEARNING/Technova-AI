# Imports PowerPoint templates into TechNova with a faithful preview (Windows + Microsoft PowerPoint).
#
#   powershell -ExecutionPolicy Bypass -File scripts/import-pptx-templates.ps1
#
# For every .pptx in templates-pptx/ (see templates-pptx/README.md):
#   1. PowerPoint itself opens the file and exports each visible slide as a picture — fonts, effects, pictures and
#      layout are exactly what PowerPoint shows (1600 px slides + 480 px thumbnails, JPG) — into
#      public/media/pptx-templates/<slug>/;
#   2. each slide is also split into layers for editing in Créativité: the texts (position, font, size, colour…) and
#      the pictures (photos and picture-filled frames, exported one by one) go to layers.raw.json and are hidden, then
#      the rest — background, patterns, shapes, decoration — is exported as the slide's « motif » (bg-NN.jpg);
#      scripts/build-pptx-layers.mjs turns that into layers.json (a TechNova Design document) and
#      src/lib/pptx-slots.json (the texts the chat's AI fills in);
#   3. src/lib/pptx-templates.json is rewritten from templates-pptx/catalog.json (titles, descriptions, category,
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

function Get-Hex([int]$c) { return "#{0:x2}{1:x2}{2:x2}" -f ($c -band 255), (($c -shr 8) -band 255), (($c -shr 16) -band 255) }

# Splits one slide into editable layers (see the header). The presentation is open read-only and never saved.
function Export-Layers($slide, [int]$num, [string]$dir, [double]$w, [double]$h, [int]$width) {
  $flat = New-Object System.Collections.ArrayList
  foreach ($s in $slide.Shapes) { if ($s.Type -eq 6) { foreach ($g in $s.GroupItems) { [void]$flat.Add($g) } } else { [void]$flat.Add($s) } }
  # What each shape becomes: "text" and "pic" are taken out of the motif, "bg" stays in it.
  $kind = @(); $cover = @()
  foreach ($s in $flat) {
    $kd = "bg"; $opaque = $false
    try {
      if ($s.Visible -eq -1) {
        $hasText = $false; try { $hasText = ($s.HasTextFrame -eq -1) -and ($s.TextFrame.HasText -eq -1) } catch {}
        $fillPic = $false; try { $fillPic = ($s.Fill.Type -eq 6) } catch {}
        if ($hasText) { $kd = "text" }
        elseif (($s.Type -eq 13 -or $fillPic) -and $s.Rotation -eq 0 -and ($s.Width * $s.Height) -lt (0.5 * $w * $h)) { $kd = "pic" }
        # A big picture, or a solid filled shape, staying in the motif hides what lies under it.
        if ($s.Rotation -eq 0) {
          if ($s.Type -eq 13 -or $fillPic) { $opaque = $true }
          else { try { $opaque = ($s.Fill.Visible -eq -1) -and ($s.Fill.Transparency -lt 0.1) -and ($s.Fill.Type -eq 1 -or $s.Fill.Type -eq 3) } catch {} }
        }
      }
    } catch {}
    $kind += $kd; $cover += $opaque
  }
  # Something hidden in PowerPoint under a shape of the motif stays in the motif (otherwise it would come out on top).
  for ($i = 0; $i -lt $flat.Count; $i++) {
    if ($kind[$i] -eq "bg") { continue }
    $s = $flat[$i]; $cx = $s.Left + $s.Width / 2; $cy = $s.Top + $s.Height / 2
    for ($j = $i + 1; $j -lt $flat.Count; $j++) {
      if ($kind[$j] -ne "bg") { continue }
      $o = $flat[$j]
      try { if ($o.Visible -ne -1) { continue } } catch { continue }
      if ($kind[$i] -eq "pic") {
        # A picture with any part of the motif drawn over it (a box, a frame, a decoration) stays in the motif.
        $ix = [math]::Min($s.Left + $s.Width, $o.Left + $o.Width) - [math]::Max($s.Left, $o.Left)
        $iy = [math]::Min($s.Top + $s.Height, $o.Top + $o.Height) - [math]::Max($s.Top, $o.Top)
        if ($ix -gt 0 -and $iy -gt 0 -and ($ix * $iy) -gt 0.01 * $s.Width * $s.Height) { $kind[$i] = "hidden"; break }
      }
      elseif ($cover[$j] -and $cx -ge $o.Left -and $cx -le $o.Left + $o.Width -and $cy -ge $o.Top -and $cy -le $o.Top + $o.Height) { $kind[$i] = "hidden"; break }
    }
  }
  $els = @(); $k = 0
  foreach ($s in $flat) {
    $k++
    if ($kind[$k - 1] -eq "bg" -or $kind[$k - 1] -eq "hidden") { continue }
    if ($kind[$k - 1] -eq "text") {
      try {
        $tf = $s.TextFrame; $tr = $tf.TextRange; $best = $null; $bl = -1
        for ($r = 1; $r -le $tr.Runs().Count; $r++) { $run = $tr.Runs($r); if ($run.Length -gt $bl) { $bl = $run.Length; $best = $run } }
        $pf = $tr.ParagraphFormat; $f2 = $s.TextFrame2.TextRange.Font
        $els += [ordered]@{
          t = "text"; l = $s.Left; tp = $s.Top; w = $s.Width; h = $s.Height; rot = $s.Rotation
          text = ([string]$tr.Text -replace "`r", "`n" -replace [string][char]11, "`n")
          font = [string]$best.Font.Name; size = $best.Font.Size; bold = ($best.Font.Bold -eq -1); italic = ($best.Font.Italic -eq -1); underline = ($best.Font.Underline -eq -1)
          color = (Get-Hex $best.Font.Color.RGB); align = $pf.Alignment; within = $pf.SpaceWithin; rule = ($pf.LineRuleWithin -eq -1)
          bullet = ($pf.Bullet.Visible -eq -1); btype = $pf.Bullet.Type; caps = ($f2.Allcaps -eq -1); spacing = $f2.Spacing
          wrap = ($tf.WordWrap -eq -1); anchor = $tf.VerticalAnchor; ml = $tf.MarginLeft; mr = $tf.MarginRight; mt = $tf.MarginTop; mb = $tf.MarginBottom
          bw = $tr.BoundWidth; bh = $tr.BoundHeight
        }
        # A text box with no fill or outline is hidden; otherwise only its text turns transparent (the box stays in the motif).
        $boxed = $false; try { $boxed = ($s.Fill.Visible -eq -1) -or ($s.Line.Visible -eq -1) } catch {}
        if ($boxed) { $s.TextFrame2.TextRange.Font.Fill.Transparency = 1 } else { $s.Visible = 0 }
      } catch { Write-Host "   texte laissé dans le motif (diapositive $num, forme $k) : $($_.Exception.Message)" }
      continue
    }
    # Photos and picture-filled frames smaller than half the slide become separate pictures the user can replace.
    if ($kind[$k - 1] -eq "pic") {
      $file = "img-{0:D2}-{1:D2}.png" -f $num, $k
      # 3× the slide's 1600 px scale (icons stay sharp when enlarged or zoomed), at most 1600 px on the long side.
      $px = [math]::Min(3 * $width / $w, 1600 / [math]::Max($s.Width, $s.Height))
      try {
        $s.Export((Join-Path $dir $file), 2, [int][math]::Max(1, $s.Width * $px), [int][math]::Max(1, $s.Height * $px))
        $els += [ordered]@{ t = "image"; l = $s.Left; tp = $s.Top; w = $s.Width; h = $s.Height; file = $file }
        $s.Visible = 0
      } catch { Write-Host "   image laissée dans le motif (diapositive $num, forme $k)" }
    }
  }
  $slide.Export((Join-Path $dir ("bg-{0:D2}.jpg" -f $num)), "JPG", $width, [int][math]::Round($width * $h / $w))
  return ,@($els)
}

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
      if (Test-Path $dir) { Get-ChildItem $dir -Include *.jpg, *.webp, *.png, *.json -File -Recurse | Remove-Item -Force }
      New-Item -ItemType Directory -Force $dir | Out-Null
      $n = 0; $layers = @()
      foreach ($slide in $pres.Slides) {
        if ($slide.SlideShowTransition.Hidden -eq -1) { continue }
        $n++
        $num = "{0:D2}" -f $n
        $slide.Export((Join-Path $dir "slide-$num.jpg"), "JPG", $Width, [int][math]::Round($Width * $h / $w))
        $slide.Export((Join-Path $dir "thumb-$num.jpg"), "JPG", $ThumbWidth, [int][math]::Round($ThumbWidth * $h / $w))
        # After the previews, the slide is changed in memory to export its motif (the file is never saved).
        $layers += ,([ordered]@{ n = $n; els = (Export-Layers $slide $n $dir $w $h $Width) })
      }
      $raw = ConvertTo-Json -InputObject ([ordered]@{ w = $w; h = $h; slides = @($layers) }) -Depth 6 -Compress
      [IO.File]::WriteAllText((Join-Path $dir "layers.raw.json"), $raw, (New-Object Text.UTF8Encoding($false)))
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
& node (Join-Path $PSScriptRoot "build-pptx-layers.mjs")
if ($LASTEXITCODE -ne 0) { Write-Warning "Calques non construits : lancez node scripts/build-pptx-layers.mjs" }
if ($problems.Count -gt 0) { Write-Warning ("Aperçus peut-être infidèles :`n" + ($problems -join "`n")) }
Write-Host "Ensuite : node --env-file=.env scripts/upload-pptx-templates.mjs (envoie les .pptx dans le stockage privé)."
