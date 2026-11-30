# Copies the same clipboard image twice and prints the resulting image-entry count.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$db = Join-Path $env:APPDATA 'com.janus.clipboard\janus.sqlite'
$first = python (Join-Path (Split-Path -Parent $PSScriptRoot) 'scripts\latest-image.py')
if (-not (Test-Path $first)) { throw "No stored image found: $first" }

$image = [System.Drawing.Image]::FromFile($first)
try {
  [System.Windows.Forms.Clipboard]::SetImage($image)
  Start-Sleep -Seconds 2
  [System.Windows.Forms.Clipboard]::SetImage($image)
  Start-Sleep -Seconds 3
} finally {
  $image.Dispose()
}

python (Join-Path (Split-Path -Parent $PSScriptRoot) 'scripts\inspect-db.py')
