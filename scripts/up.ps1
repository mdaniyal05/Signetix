$ErrorActionPreference = "Stop"
$repoRoot = Split-Path $PSScriptRoot -Parent
Set-Location $repoRoot

docker compose up -d --build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$targets = @(
    @{ Name = "backend"; Url = "http://localhost:8080/" },
    @{ Name = "ml"; Url = "http://localhost:8000/health" },
    @{ Name = "frontend"; Url = "http://localhost:5173/" }
)

Write-Host ""
Write-Host "Waiting for services to become healthy..."

$deadline = (Get-Date).AddSeconds(180)
foreach ($target in $targets) {
    $ready = $false
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $target.Url -UseBasicParsing -TimeoutSec 5
            if ($response.StatusCode -eq 200) { $ready = $true; break }
        } catch {
            Start-Sleep -Seconds 3
        }
    }
    if ($ready) {
        Write-Host ("  " + $target.Name + " ready")
    } else {
        Write-Host ("  " + $target.Name + " not ready yet, check: docker compose logs " + $target.Name)
    }
}

Write-Host ""
Write-Host "Signetix is running:"
Write-Host "  App       http://localhost:5173"
Write-Host "  Backend   http://localhost:8080"
Write-Host "  ML        http://localhost:8000/health"
