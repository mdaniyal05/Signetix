param([string]$Service)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path $PSScriptRoot -Parent
Set-Location $repoRoot

if ($Service) {
    docker compose logs -f $Service
} else {
    docker compose logs -f
}
