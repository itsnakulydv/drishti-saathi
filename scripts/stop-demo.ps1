<#
.SYNOPSIS
    Stops Drishti Saathi demo processes recorded in $env:TEMP\drishti-saathi-demo-pids.json.
#>
$ErrorActionPreference = "Stop"

$PidFile = Join-Path $env:TEMP "drishti-saathi-demo-pids.json"

if (-not (Test-Path $PidFile)) {
    Write-Host "[info] No demo PID file found at $PidFile. Nothing to stop."
    exit 0
}

$state = Get-Content -Path $PidFile -Raw | ConvertFrom-Json

function Stop-RecordedProcessTree {
    param(
        [string]$Label,
        $RecordedPid
    )
    if ($null -eq $RecordedPid) {
        return
    }
    $targetPid = [int]$RecordedPid
    $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
    if (-not $proc) {
        Write-Host "[info] $Label process (PID $targetPid) is no longer running."
        return
    }
    Write-Host "[stop] Stopping $Label process tree (PID $targetPid)..."
    & taskkill.exe /F /T /PID $targetPid | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Stop-Process -Id $targetPid -Force -ErrorAction SilentlyContinue
    }
}

Stop-RecordedProcessTree -Label "frontend" -RecordedPid $state.frontend_pid
Stop-RecordedProcessTree -Label "backend" -RecordedPid $state.backend_pid

Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
Write-Host "[ok] Demo stopped and $PidFile removed."
