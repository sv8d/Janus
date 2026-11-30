param([string]$Keys = '^+v', [string]$OutDir = 'X:\opencode-temp\anim')
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class FocusUtil { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); }
"@
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$p = Get-Process janus -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $p) { throw 'JANUS is not running' }
[FocusUtil]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
Start-Sleep -Milliseconds 300

function Capture($name) {
  $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $bmp.Save((Join-Path $OutDir $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

$w = New-Object -ComObject WScript.Shell
$w.SendKeys($Keys)
Capture 'frame-000.png'
Start-Sleep -Milliseconds 80
Capture 'frame-080.png'
Start-Sleep -Milliseconds 100
Capture 'frame-180.png'
Start-Sleep -Milliseconds 220
Capture 'frame-400.png'
Write-Output $OutDir
