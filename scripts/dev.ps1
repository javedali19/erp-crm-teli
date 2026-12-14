# Development Startup Script (PowerShell)
param(
    [ValidateSet("all", "core", "erp", "crm", "teli")]
    [string]$Target = "core"
)

Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "Starting NEXUS Platform ($Target)" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan

# 1. Start Docker Containers if Docker is running
if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "[1/2] Starting Local PostgreSQL, Redis & Pub/Sub Emulator..." -ForegroundColor Green
    docker-compose up -d
} else {
    Write-Host "[1/2] Docker not detected; skipping container startup." -ForegroundColor Yellow
}

# 2. Launch Frontend(s)
Write-Host "[2/2] Launching Next.js App(s)..." -ForegroundColor Green
switch ($Target) {
    "core" { npm run dev:core }
    "erp"  { npm run dev:erp }
    "crm"  { npm run dev:crm }
    "teli" { npm run dev:teli }
    "all"  {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev:core"
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev:erp"
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev:crm"
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev:teli"
        Write-Host "Started Core (:3000), ERP (:3001), CRM (:3002), TELI (:3003)." -ForegroundColor Green
    }
}
