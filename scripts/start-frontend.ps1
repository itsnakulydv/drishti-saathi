<#
.SYNOPSIS
    Starts the Drishti Saathi Expo frontend for local demo/development (PowerShell 5.1).
#>
param(
    [int]$BackendPort = 8000,
    [switch]$Native
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $RepoRoot "frontend"
$PidFile = Join-Path $env:TEMP "drishti-saathi-demo-pids.json"

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
$npxCmd = Get-Command npx.cmd -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd -or -not $npxCmd) {
    Write-Error "Node.js, npm.cmd, and npx.cmd are required on PATH."
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Error "frontend\node_modules not found. Run 'npm ci' inside frontend\ first."
}

$apiBaseUrl = "http://127.0.0.1:$BackendPort"
$expoArgs = if ($Native) { @("expo", "start", "-c") } else { @("expo", "start", "--web", "-c") }

$prevApiUrl = $env:EXPO_PUBLIC_API_BASE_URL
try {
    $env:EXPO_PUBLIC_API_BASE_URL = $apiBaseUrl
    Write-Host "[frontend] Starting Expo ($($expoArgs -join ' ')) with EXPO_PUBLIC_API_BASE_URL=$apiBaseUrl..."
    $proc = Start-Process `
        -FilePath $npxCmd.Source `
        -ArgumentList $expoArgs `
        -WorkingDirectory $FrontendDir `
        -PassThru
}
finally {
    if ($null -eq $prevApiUrl) { Remove-Item Env:EXPO_PUBLIC_API_BASE_URL -ErrorAction SilentlyContinue } else { $env:EXPO_PUBLIC_API_BASE_URL = $prevApiUrl }
}

$pidState = @{}
if (Test-Path $PidFile) {
    try {
        $existing = Get-Content -Path $PidFile -Raw | ConvertFrom-Json
        if ($null -ne $existing.backend_pid) { $pidState["backend_pid"] = [int]$existing.backend_pid }
        if ($null -ne $existing.backend_port) { $pidState["backend_port"] = [int]$existing.backend_port }
        if ($null -ne $existing.provider) { $pidState["provider"] = [string]$existing.provider }
    }
    catch {
        $pidState = @{}
    }
}
$pidState["frontend_pid"] = [int]$proc.Id
$pidState["frontend_mode"] = if ($Native) { "native" } else { "web" }
$pidState["started_at"] = (Get-Date).ToString("o")

$pidState | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8
Write-Host "[ok] Frontend process started (PID $($proc.Id))."
