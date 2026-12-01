$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

Write-Host "Construyendo imagen..." -ForegroundColor Cyan
docker compose build

Write-Host "Aplicando migraciones y seed..." -ForegroundColor Cyan
docker compose --profile seed run --rm seed
