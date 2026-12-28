$ErrorActionPreference = "Stop"
$repoRoot = Split-Path $PSScriptRoot -Parent
$source = Join-Path $PSScriptRoot "launcher\Signetix.cs"
$output = Join-Path $repoRoot "Signetix.exe"

$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
if (-not (Test-Path $csc)) {
    Write-Error "csc.exe (.NET Framework) was not found. Install the .NET Framework, or build Signetix.cs with the .NET SDK."
    exit 1
}

& $csc /nologo /optimize+ /target:exe /platform:anycpu /reference:System.dll /out:"$output" "$source"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ("Built " + $output)
