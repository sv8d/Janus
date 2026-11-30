# Generates the JANUS application icons (no external tools required on Windows).
Add-Type -AssemblyName System.Drawing

$root = Join-Path (Split-Path -Parent $PSScriptRoot) 'src-tauri\icons'
New-Item -ItemType Directory -Force -Path $root | Out-Null

function New-JanusBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  # near-black charcoal background
  $bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 16, 17, 19))
  $g.FillRectangle($bg, 0, 0, $size, $size)

  # subtle amber frame
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 196, 138, 66), [Math]::Max(1, [int]($size / 64)))
  $margin = [int]($size * 0.12)
  $g.DrawRectangle($pen, $margin, $margin, $size - 2 * $margin - 1, $size - 2 * $margin - 1)

  # the "J" glyph, amber
  $fontSize = [int]($size * 0.56)
  $font = New-Object System.Drawing.Font('Segoe UI Semibold', $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 168, 84))
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $rect = [System.Drawing.RectangleF]::new(0, -[single]($size * 0.04), [single]$size, [single]$size)
  $g.DrawString('J', $font, $brush, $rect, $sf)

  $g.Dispose(); $font.Dispose(); $brush.Dispose(); $pen.Dispose(); $bg.Dispose(); $sf.Dispose()
  return $bmp
}

foreach ($size in @(32, 128, 256, 512)) {
  $bmp = New-JanusBitmap $size
  $name = switch ($size) {
    32   { '32x32.png' }
    128  { '128x128.png' }
    256  { 'icon.png' }
    512  { '128x128@2x.png' }
  }
  $bmp.Save((Join-Path $root $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

# ICO from the 256px bitmap
$icoBmp = New-JanusBitmap 256
$hicon = $icoBmp.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($hicon)
$fs = [System.IO.File]::Create((Join-Path $root 'icon.ico'))
$icon.Save($fs)
$fs.Dispose(); $icon.Dispose(); $icoBmp.Dispose()

Get-ChildItem $root | Select-Object Name, Length | Format-Table -AutoSize
