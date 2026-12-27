<#
.SYNOPSIS
    Starts the Drishti Saathi FastAPI backend for local demo/development (PowerShell 5.1).
#>
param(
    [int]$Port = 8000,
    [ValidateSet("mock", "antigravity_cli")]
    [string]$Provider = "mock"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$PidFile = Join-Path $env:TEMP "drishti-saathi-demo-pids.json"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Backend virtual environment not found at $VenvPython."
}

Write-Host "[backend] Running pip check..."
& $VenvPython -m pip check
if ($LASTEXITCODE -ne 0) {
    Write-Error "pip check failed in backend virtual environment."
}

$existingListener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($existingListener) {
    Write-Error "Port $Port is already in use by PID $($existingListener.OwningProcess). Stop it manually or pass -Port <free_port>."
}

$prevProvider = $env:AI_PROVIDER
$prevHost = $env:HOST
$prevPort = $env:PORT

try {
    $env:AI_PROVIDER = $Provider
    $env:HOST = "127.0.0.1"
    $env:PORT = "$Port"

    Write-Host "[backend] Starting uvicorn on 127.0.0.1:$Port (AI_PROVIDER=$Provider)..."
    $proc = Start-Process `
        -FilePath $VenvPython `
        -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$Port") `
        -WorkingDirectory $BackendDir `
        -PassThru
}
finally {
    if ($null -eq $prevProvider) { Remove-Item Env:AI_PROVIDER -ErrorAction SilentlyContinue } else { $env:AI_PROVIDER = $prevProvider }
    if ($null -eq $prevHost) { Remove-Item Env:HOST -ErrorAction SilentlyContinue } else { $env:HOST = $prevHost }
    if ($null -eq $prevPort) { Remove-Item Env:PORT -ErrorAction SilentlyContinue } else { $env:PORT = $prevPort }
}

$healthUrl = "http://127.0.0.1:$Port/health"
$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
    if ($proc.HasExited) {
        Write-Error "Backend process (PID $($proc.Id)) exited unexpectedly with code $($proc.ExitCode)."
    }
    try {
        $resp = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
        if ($resp.StatusCode -eq 200) {
            $healthy = $true
            break
        }
    }
    catch {
        Start-Sleep -Milliseconds 500
    }
}

if (-not $healthy) {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Write-Error "Backend failed to respond HTTP 200 at $healthUrl within 15 seconds."
}

$pidState = @{}
if (Test-Path $PidFile) {
    try {
        $existing = Get-Content -Path $PidFile -Raw | ConvertFrom-Json
        if ($null -ne $existing.frontend_pid) {
            $pidState["frontend_pid"] = [int]$existing.frontend_pid
        }
    }
    catch {
        $pidState = @{}
    }
}
$pidState["backend_pid"] = [int]$proc.Id
$pidState["backend_port"] = $Port
$pidState["provider"] = $Provider
$pidState["started_at"] = (Get-Date).ToString("o")

$pidState | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8
Write-Host "[ok] Backend ready (PID $($proc.Id)) at $healthUrl"
