Add-Type -AssemblyName System.Drawing

$src = 'X:\janus\januslogo.png'
$out = 'X:\janus\src-tauri\icons'

function New-Square([int]$size, [string]$dst) {
  $img = [System.Drawing.Image]::FromFile($src)
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $ratio = $img.Width / $img.Height
  $w = [int]($size * $ratio)
  $h = $size
  $g.DrawImage($img, (New-Object System.Drawing.RectangleF(0, 0, $w, $h)), (New-Object System.Drawing.RectangleF(0, 0, $w, $h)))
  $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $img.Dispose()
  return $dst
}

New-Square 512 'X:\janus\src-tauri\icons\icon.png'
New-Square 256 'X:\janus\src-tauri\icons\256x256.png'
New-Square 128 'X:\janus\src-tauri\icons\128x128.png'
New-Square 128 'X:\janus\src-tauri\icons\128x128@2x.png'
New-Square 32  'X:\janus\src-tauri\icons\32x32.png'
New-Square 512 'X:\janus\src-tauri\icons\512x512.png'

$bmp = New-Object System.Drawing.Bitmap(512, 512)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Transparent)
$img2 = [System.Drawing.Image]::FromFile('X:\janus\src-tauri\icons\icon.png')
$g.DrawImage($img2, (New-Object System.Drawing.RectangleF(0, 0, 512, 512)), (New-Object System.Drawing.RectangleF(0, 0, 512, 512)))
$ico = [System.Drawing.Icon]::new($bmp)
$ico.Save('X:\janus\src-tauri\icons\icon.ico')
$bmp.Dispose(); $g.Dispose(); $ico.Dispose(); $img2.Dispose()

Get-ChildItem $out | ForEach-Object { Write-Output "$($_.Name) $($_.Length)" }
