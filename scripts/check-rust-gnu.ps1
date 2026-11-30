# Compile-check JANUS with the portable GNU toolchain (used when MSVC build tools are unavailable).
$env:RUSTUP_HOME = 'X:\rustup'
$env:CARGO_HOME = 'X:\cargo'
$env:Path = 'X:\cargo\bin;C:\msys64\mingw64\bin;' + $env:Path

Push-Location (Join-Path (Split-Path -Parent $PSScriptRoot) 'src-tauri')
try {
  cargo check --all-targets
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  cargo test
} finally {
  Pop-Location
}
