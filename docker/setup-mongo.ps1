# FinWise AI – start Docker MongoDB, apply indexes + seed
# Run from repo root:
#   powershell -ExecutionPolicy Bypass -File .\docker\setup-mongo.ps1
# Requires: Docker Desktop running

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $Root "database\indexes\create-indexes.mongodb.js"))) {
  $Root = (Get-Location).Path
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
  Write-Host "  Set-Service MongoDB -StartupType Manual" -ForegroundColor Yellow
  Write-Host ""
}

$composeFile = Join-Path $Root "docker\docker-compose.yml"
Write-Host "==> Starting finwise-mongo via Compose..."
docker compose -f $composeFile up -d mongo
if ($LASTEXITCODE -ne 0) {
  Write-Error "docker compose up failed."
}

Write-Host "==> Waiting for MongoDB to accept connections..."
$ready = $false
for ($i = 1; $i -le 60; $i++) {
  $running = docker inspect -f "{{.State.Running}}" finwise-mongo 2>$null
  if ("$running".Trim() -ne "true") {
    Write-Host "  [$i] container not running yet..."
    Start-Sleep -Seconds 3
    continue
  }
  # Prefer health status when available; fall back to ping
  $health = docker inspect -f "{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}" finwise-mongo 2>$null
  if ("$health".Trim() -eq "healthy") {
    $ready = $true
    break
  }
  $ping = ""
  try {
    $ping = docker exec finwise-mongo mongosh --quiet --eval "db.runCommand({ ping: 1 }).ok" 2>$null
  } catch {
    $ping = ""
  }
  if ("$ping".Trim() -eq "1") {
    $ready = $true
    break
  }
  Write-Host "  [$i] waiting... (health=$health)"
  Start-Sleep -Seconds 3
}
if (-not $ready) {
  Write-Error "MongoDB did not become ready in time. Try: docker logs finwise-mongo"
}

$idx = Join-Path $Root "database\indexes\create-indexes.mongodb.js"
$seed = Join-Path $Root "database\seeds\seed-finwise.mongodb.js"
if (-not (Test-Path $idx)) { Write-Error "Missing $idx" }
if (-not (Test-Path $seed)) { Write-Error "Missing $seed" }

Write-Host "==> Applying indexes..."
docker cp $idx "finwise-mongo:/tmp/create-indexes.mongodb.js"
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/create-indexes.mongodb.js
if ($LASTEXITCODE -ne 0) { Write-Error "Index script failed." }

Write-Host "==> Seeding demo data..."
docker cp $seed "finwise-mongo:/tmp/seed-finwise.mongodb.js"
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet /tmp/seed-finwise.mongodb.js
if ($LASTEXITCODE -ne 0) { Write-Error "Seed script failed." }

Write-Host "==> Verify..."
docker exec finwise-mongo mongosh "mongodb://localhost:27017/finwise" --quiet --eval "printjson({ collections: db.getCollectionNames().sort(), users: db.users.countDocuments(), email: db.users.findOne({}, { email: 1, _id: 0 }), amountType: db.transactions.findOne({ type: 'expense' }).amount._bsontype })"

Write-Host ""
Write-Host "Done. Compass / apps URI:" -ForegroundColor Green
Write-Host "  mongodb://127.0.0.1:27017/finwise"
Write-Host ""
Write-Host "If Compass is empty: stop Windows MongoDB (Admin), reconnect, refresh."
