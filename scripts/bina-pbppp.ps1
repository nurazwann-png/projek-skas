# Bina MyKeberhasilan PBPPP (folder ..\..\PBPPP) untuk portal dan salin ke public\pbppp.
# Jalankan sebelum deploy apabila kod PBPPP berubah:  & .\scripts\bina-pbppp.ps1
$ErrorActionPreference = 'Stop'
$portal = Split-Path -Parent $PSScriptRoot
$sumber = Join-Path $portal '..\..\PBPPP' | Resolve-Path
$keluar = Join-Path $sumber 'dist-portal'
$sasaran = Join-Path $portal 'public\pbppp'

Push-Location $sumber
# Amaran vite ditulis ke stderr; kejayaan ditentukan oleh kod keluar sahaja
$ErrorActionPreference = 'Continue'
try {
  npx tsc -b
  if ($LASTEXITCODE -ne 0) { throw 'Semakan TypeScript PBPPP gagal.' }
  npx vite build --mode portal --outDir dist-portal --emptyOutDir
  if ($LASTEXITCODE -ne 0) { throw 'Binaan PBPPP gagal.' }
} finally { Pop-Location; $ErrorActionPreference = 'Stop' }

if (Test-Path $sasaran) { Remove-Item -Recurse -Force $sasaran }
Copy-Item -Recurse $keluar $sasaran
# sw.js binaan biasa tidak digunakan dalam portal (pekerja servis portal menyimpan /pbppp/)
Remove-Item -Force (Join-Path $sasaran 'sw.js') -ErrorAction SilentlyContinue
Write-Host "PBPPP disalin ke $sasaran"
