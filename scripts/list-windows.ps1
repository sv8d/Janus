param([int]$ProcessId)
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class WinInspector {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@

$found = New-Object System.Collections.ArrayList
$callback = [WinInspector+EnumWindowsProc] {
  param($handle, $ignored)
  $id = 0
  [WinInspector]::GetWindowThreadProcessId($handle, [ref]$id) | Out-Null
  if ($id -eq $ProcessId -and [WinInspector]::IsWindowVisible($handle)) {
    $text = New-Object System.Text.StringBuilder 256
    [WinInspector]::GetWindowText($handle, $text, 256) | Out-Null
    [void]$found.Add([pscustomobject]@{ Handle = $handle; Title = $text.ToString() })
  }
  return $true
}
[WinInspector]::EnumWindows($callback, [IntPtr]::Zero) | Out-Null
$found | Format-Table -AutoSize
