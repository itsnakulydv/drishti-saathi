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

$existingListener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($existingListener) {
    Write-Error "Port $Port is already in use by PID $($existingListener.OwningProcess). Stop it manually or pass -Port <free_port>."
}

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

function ConvertFrom-SecureStringPlaintext {
    param([System.Security.SecureString]$SecureValue)
    $bstr = [System.IntPtr]::Zero
    try {
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureValue)
        return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    }
    finally {
        if ($bstr -ne [System.IntPtr]::Zero) {
            [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
    }
}

function Test-StrongToken {
    param([string]$TokenValue)
    if ([string]::IsNullOrWhiteSpace($TokenValue)) {
        return $false
    }
    if ($TokenValue -match "^[0-9a-fA-F]{64}$") {
        return $true
    }
    $utf8Bytes = [System.Text.Encoding]::UTF8.GetByteCount($TokenValue)
    if ($utf8Bytes -lt 32 -or $TokenValue.Length -lt 32) {
        return $false
    }
    $uniqueChars = ($TokenValue.ToCharArray() | Select-Object -Unique).Count
    return ($uniqueChars -ge 8)
}

$DefaultCorsOrigins = @(
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:8081",
    "http://localhost:19006",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:8081",
    "http://127.0.0.1:19006"
)

if (Test-Path Env:LOCAL_APP_TOKEN) {
    Remove-Item Env:LOCAL_APP_TOKEN
}

$plainToken = $null
if ($Lan) {
    $lanIp = Get-PrivateLanIPv4
    if (-not $lanIp) {
        Write-Error "Could not detect an active private LAN IPv4 address. Connect to Wi-Fi/LAN or run without -Lan."
    }
    $BindHost = "0.0.0.0"
    $ApiBaseUrl = "http://$($lanIp):$Port"
    $LanExpoWebOrigin = "http://$($lanIp):8081"
    $CorsOrigins = ($DefaultCorsOrigins + $LanExpoWebOrigin) -join ","

    Write-Host "[lan] Binding backend to 0.0.0.0:$Port (LAN URL: $ApiBaseUrl)"
    Write-Host "[lan] To generate a 64-char hex token (32 bytes entropy) in another terminal, run:"
    Write-Host "      python -c `"import secrets; print(secrets.token_hex(32))`""
    $secureToken = Read-Host -Prompt "Enter LOCAL_APP_TOKEN (64-char hex or >=32 bytes)" -AsSecureString
    try {
        $plainToken = ConvertFrom-SecureStringPlaintext -SecureValue $secureToken
    }
    finally {
        $secureToken.Dispose()
    }

    if (-not (Test-StrongToken -TokenValue $plainToken)) {
        $plainToken = $null
        Write-Error "Token rejected: provide a 64-character hex token or at least 32 bytes with >= 8 unique characters."
    }

    $env:LOCAL_APP_TOKEN = $plainToken
    $env:ENABLE_DOCS = "false"
    $env:CORS_ORIGINS = $CorsOrigins
    Write-Host "[lan] Allowed Expo Web LAN origin: $LanExpoWebOrigin"
    Write-Host "[lan] Ensure Windows Defender Firewall allows inbound TCP $Port on your Private network profile."
}
else {
    $BindHost = "127.0.0.1"
    $ApiBaseUrl = "http://localhost:$Port"
    $env:ENABLE_DOCS = "true"
    $env:CORS_ORIGINS = ($DefaultCorsOrigins -join ",")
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

# Immediately clear LOCAL_APP_TOKEN from launcher environment before starting Expo
if (Test-Path Env:LOCAL_APP_TOKEN) {
    Remove-Item Env:LOCAL_APP_TOKEN
}
$plainToken = $null
[System.GC]::Collect()

Write-Host "[start] Launching Expo frontend window (without LOCAL_APP_TOKEN)..."
$frontendProc = Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoExit", "-Command", $frontendCmd) -PassThru

Write-Host ""
Write-Host "Drishti Saathi dev servers started:"
Write-Host "  Backend PID : $($backendProc.Id) ($ApiBaseUrl/health)"
Write-Host "  Frontend PID: $($frontendProc.Id)"
if ($Lan) {
    Write-Host "  Next step   : Enter the same token in Drishti Saathi Settings -> Local Backend Access Token."
}
Write-Host "To stop: press Ctrl+C in each launched PowerShell window, or run:"
Write-Host "  Stop-Process -Id $($backendProc.Id), $($frontendProc.Id)"
