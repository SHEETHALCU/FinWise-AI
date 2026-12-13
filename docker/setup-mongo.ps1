# FinWise AI – start Docker MongoDB, apply indexes + seed
# Run from anywhere:  .\docker\setup-mongo.ps1
# Requires: Docker Desktop running

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $Root "database\indexes\create-indexes.mongodb.js"))) {
  $Root = Get-Location
}

Write-Host "==> Checking Docker..."
docker info 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Error "Docker is not running. Start Docker Desktop and retry."
}

$mongoSvc = Get-Service -Name MongoDB -ErrorAction SilentlyContinue
if ($mongoSvc -and $mongoSvc.Status -eq "Running") {
  Write-Host ""
  Write-Host "WARNING: Windows MongoDB service is RUNNING on port 27017." -ForegroundColor Yellow
  Write-Host "Compass may show that instance instead of Docker." -ForegroundColor Yellow
  Write-Host "Recommended (Admin PowerShell): Stop-Service MongoDB" -ForegroundColor Yellow
  Write-Host ""
}

Write-Host "==> Starting finwise-mongo via Compose..."
docker compose -f (Join-Path $Root "docker\docker-compose.yml") up -d

Write-Host "==> Waiting for Mongo health..."
$ready = $false
for ($i = 1; $i -le 30; $i++) {
  $ping = docker exec finwise-mongo mongosh --quiet --eval "db.runCommand({ ping: 1 }).ok" 2>$null
  if ("$ping".Trim() -eq "1") { $ready = $true; break }
  Start-Sleep -Seconds 2
}
if (-not $ready) { Write-Error "MongoDB did not become ready in time." }

$idx = Join-Path $Root "database\indexes\create-indexes.mongodb.js"
$seed = Join-Path $Root "database\seeds\seed-finwise.mongodb.js"

Write-Host "==> Applying indexes..."
docker cp $idx "finwise-mongo:/tmp/create-indexes.mongodb.js"
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/create-indexes.mongodb.js

Write-Host "==> Seeding demo data..."
docker cp $seed "finwise-mongo:/tmp/seed-finwise.mongodb.js"
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/seed-finwise.mongodb.js

Write-Host "==> Verify..."
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet --eval "printjson({ collections: db.getCollectionNames().sort(), users: db.users.countDocuments(), email: db.users.findOne({}, { email: 1, _id: 0 }) })"

Write-Host ""
Write-Host "Done. Compass / apps URI:" -ForegroundColor Green
Write-Host "  mongodb://127.0.0.1:27017/finwise"
Write-Host ""
Write-Host "If Compass is empty: stop Windows MongoDB (Admin), reconnect, refresh."
