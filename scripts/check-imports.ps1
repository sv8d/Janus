param([Parameter(Mandatory = $true)][string]$Exe)
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class ImportProbe {
  [DllImport("kernel32.dll", SetLastError = true)] public static extern IntPtr LoadLibraryA(string name);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern IntPtr GetProcAddress(IntPtr module, string name);
}
"@

$lines = & 'C:\msys64\mingw64\bin\objdump.exe' -p $Exe 2>&1
$current = ''
$missing = New-Object System.Collections.ArrayList
foreach ($line in $lines) {
  if ($line -match 'DLL Name:\s*(\S+)') { $current = $Matches[1]; continue }
  if ($current -and $line -match '^\s*[0-9a-f]+\s+<none>\s+[0-9a-f]+\s+(\S+)') {
    $name = $Matches[1]
    if ($name -match '^\d+$') { continue }
    $module = [ImportProbe]::LoadLibraryA($current)
    if ($module -eq [IntPtr]::Zero) {
      [void]$missing.Add("$current :: $name (DLL not loadable)")
    } elseif ([ImportProbe]::GetProcAddress($module, $name) -eq [IntPtr]::Zero) {
      [void]$missing.Add("$current :: $name")
    }
  }
}
$missing | Sort-Object -Unique
