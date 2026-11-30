# End-to-end smoke test: launch JANUS, copy text, verify it was persisted to SQLite.
param([string]$Exe)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = if ($Exe) { $Exe } else { Join-Path $root 'src-tauri\target\release\janus.exe' }
if (-not (Test-Path $exe)) { throw "Build JANUS first: npm run tauri build -- --no-bundle" }

$db = Join-Path $env:APPDATA 'com.janus.clipboard\janus.sqlite'
if (Test-Path $db) { Remove-Item $db -Force }

$process = Start-Process -FilePath $exe -PassThru
try {
  Start-Sleep -Seconds 6
  if ($process.HasExited) { throw "JANUS exited during startup (code $($process.ExitCode))" }
  if (-not (Test-Path $db)) { throw "Database was not created at $db" }

  $marker = "JANUS-SMOKE-$([guid]::NewGuid().ToString('N'))"
  Set-Clipboard -Value $marker
  Start-Sleep -Seconds 3

  $found = python -c @"
import os, sqlite3, sys
path = os.path.join(os.environ['APPDATA'], 'com.janus.clipboard', 'janus.sqlite')
con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
rows = con.execute('SELECT content FROM entries WHERE content = ?', (sys.argv[1],)).fetchall()
print(len(rows))
"@ $marker

  if ([int]$found -lt 1) { throw "Clipboard entry was not persisted" }
  Write-Output "PASS: process alive, database created, clipboard entry persisted ($marker)"
} finally {
  if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force }
}
