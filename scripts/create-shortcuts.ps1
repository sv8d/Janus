# Creates per-user Desktop and Start menu shortcuts for the built JANUS executable.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'src-tauri\target\release\janus.exe'
$icon = Join-Path $root 'src-tauri\icons\icon.ico'
if (-not (Test-Path $exe)) { throw "Build first: npm run tauri build" }

$shell = New-Object -ComObject WScript.Shell
$locations = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'JANUS')
)
New-Item -ItemType Directory -Force -Path $locations[1] | Out-Null

foreach ($location in $locations) {
  $shortcut = $shell.CreateShortcut((Join-Path $location 'JANUS.lnk'))
  $shortcut.TargetPath = $exe
  $shortcut.WorkingDirectory = Split-Path -Parent $exe
  $shortcut.IconLocation = if (Test-Path $icon) { $icon } else { $exe }
  $shortcut.Description = 'Your clipboard has a memory'
  $shortcut.Save()
  Write-Output "Created: $(Join-Path $location 'JANUS.lnk')"
}
