<#
.SYNOPSIS
    Unified local development launcher for Drishti Saathi (Backend + Expo Frontend).
    Compatible with Windows PowerShell 5.1.

.DESCRIPTION
    Starts the FastAPI backend in explicit mock mode (AI_PROVIDER=mock) and the Expo
    frontend in separate windows without modifying tracked files or writing secrets to disk.
    Use -Lan to bind to an active private LAN IPv4 address for Expo Go testing on a phone.
#>
param(
    [switch]$Lan,
    [int]$Port = 8000
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"
$FrontendDir = Join-Path $RepoRoot "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Backend virtual environment not found at $VenvPython. Create it and run: pip install --require-hashes -r requirements.txt"
}

$pyVersionOut = & $VenvPython --version 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to execute $VenvPython"
}
Write-Host "[check] $pyVersionOut"

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    Write-Error "Node.js and npm.cmd are required on PATH."
}
$nodeVer = & node --version
Write-Host "[check] Node.js $nodeVer"

function Get-PrivateLanIPv4 {
    $excludedPattern = "vEthernet|Hyper-V|WSL|VirtualBox|VMware|TAP|TUN|WireGuard|Tailscale|ZeroTier|Docker|Loopback"
    $candidates = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.PrefixOrigin -ne "WellKnown" -and
        $_.InterfaceAlias -notmatch $excludedPattern -and
        (
            $_.IPAddress -like "192.168.*" -or
            $_.IPAddress -like "10.*" -or
            ($_.IPAddress -match "^172\.(1[6-9]|2[0-9]|3[0-1])\.")
        )
    } | Sort-Object -Property InterfaceMetric

    foreach ($addr in $candidates) {
        $adapter = Get-NetAdapter -InterfaceIndex $addr.InterfaceIndex -ErrorAction SilentlyContinue
        if ($adapter -and $adapter.Status -eq "Up") {
            return $addr.IPAddress
        }
    }
    return $null
}

function New-RandomTokenHex {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    }
    finally {
        $rng.Dispose()
    }
    return ([System.BitConverter]::ToString($bytes)).Replace("-", "").ToLowerInvariant()
}

if ($Lan) {
    $lanIp = Get-PrivateLanIPv4
    if (-not $lanIp) {
        Write-Error "Could not detect an active private LAN IPv4 address. Connect to Wi-Fi/LAN or run without -Lan."
    }
    $BindHost = "0.0.0.0"
    $ApiBaseUrl = "http://$($lanIp):$Port"
    $env:LOCAL_APP_TOKEN = New-RandomTokenHex
    Write-Host "[lan] Binding backend to 0.0.0.0:$Port (LAN URL: $ApiBaseUrl)"
    Write-Host "[lan] Generated an ephemeral 32-byte LOCAL_APP_TOKEN in backend process memory (not logged or written to disk)."
    Write-Host "[lan] Note: If your phone receives HTTP 401, set a known LOCAL_APP_TOKEN in backend\.env (or your shell) and enter it in Settings -> Local Backend Access Token."
    Write-Host "[lan] Ensure Windows Defender Firewall allows inbound TCP $Port on your Private network profile."
}
else {
    $BindHost = "127.0.0.1"
    $ApiBaseUrl = "http://localhost:$Port"
    if (Test-Path Env:LOCAL_APP_TOKEN) {
        Remove-Item Env:LOCAL_APP_TOKEN
    }
    Write-Host "[loopback] Binding backend to 127.0.0.1:$Port (Frontend URL: $ApiBaseUrl)"
}

$env:AI_PROVIDER = "mock"
$env:HOST = $BindHost
$env:PORT = "$Port"
$env:EXPO_PUBLIC_API_BASE_URL = $ApiBaseUrl

$backendCmd = "Set-Location '$BackendDir'; .\.venv\Scripts\uvicorn.exe app.main:app --host $BindHost --port $Port"
$frontendCmd = "Set-Location '$FrontendDir'; npx.cmd expo start -c"

Write-Host "[start] Launching backend window (AI_PROVIDER=mock)..."
$backendProc = Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoExit", "-Command", $backendCmd) -PassThru

Write-Host "[start] Launching Expo frontend window..."
$frontendProc = Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoExit", "-Command", $frontendCmd) -PassThru

# Clear sensitive token from launcher environment after child processes inherit it
if (Test-Path Env:LOCAL_APP_TOKEN) {
    Remove-Item Env:LOCAL_APP_TOKEN
}

Write-Host ""
Write-Host "Drishti Saathi dev servers started:"
Write-Host "  Backend PID : $($backendProc.Id) ($ApiBaseUrl/health)"
Write-Host "  Frontend PID: $($frontendProc.Id)"
Write-Host "To stop: press Ctrl+C in each launched PowerShell window, or run:"
Write-Host "  Stop-Process -Id $($backendProc.Id), $($frontendProc.Id)"
