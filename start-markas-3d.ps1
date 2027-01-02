# Skrip 1-klik: MARKAS-AI 3D Office (Bridge :3100 + Vite :5173)
$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
  Write-Host 'Bun tidak dijumpai. Pasang dari https://bun.sh' -ForegroundColor Red
  exit 1
}
if (-not (Test-Path 'node_modules')) {
  Write-Host 'Memasang dependensi (bun install)...' -ForegroundColor Cyan
  bun install
}

# Buka pelayar selepas 4 saat (tidak menyekat)
Start-Job -ScriptBlock { Start-Sleep -Seconds 4; Start-Process 'http://localhost:5173' } | Out-Null

Write-Host 'Memulakan MARKAS-AI 3D Office... (Ctrl+C untuk berhenti)' -ForegroundColor Green
bun run office
