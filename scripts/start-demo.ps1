<#
.SYNOPSIS
    Launches Drishti Saathi backend and frontend together for local demo (PowerShell 5.1).
#>
param(
    [int]$BackendPort = 8000,
    [ValidateSet("mock", "antigravity_cli")]
    [string]$Provider = "mock",
    [switch]$Native
)

$ErrorActionPreference = "Stop"

& (Join-Path $PSScriptRoot "start-backend.ps1") -Port $BackendPort -Provider $Provider
& (Join-Path $PSScriptRoot "start-frontend.ps1") -BackendPort $BackendPort -Native:$Native

Write-Host ""
Write-Host "=== Drishti Saathi Demo Running ==="
Write-Host "  Backend Health : http://127.0.0.1:$BackendPort/health"
if ($Native) {
    Write-Host "  Frontend Mode  : Expo Native (scan QR code in the Expo terminal window)"
}
else {
    Write-Host "  Frontend Web   : http://localhost:8081"
}
Write-Host "  Stop Demo      : .\scripts\stop-demo.ps1"
Write-Host ""
