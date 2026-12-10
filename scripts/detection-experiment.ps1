<#
.SYNOPSIS
  Operator script for the bug-detection experiment (Prompt 13). NOT part of the test harness.

.DESCRIPTION
  For each run it:
    1. sets the product's defect switch (PRODUCT_DEFECTS) for the containers only;
    2. recreates backend + frontend so the switch takes effect;
    3. resets the environment (clears faults, resets and restarts the simulator) and waits for health;
    4. REMOVES the switch from this shell before starting the tests, so the test runner process
       never inherits it;
    5. runs the same unchanged suite (`npm run baseline` in e2e/);
    6. copies the harness's reports to experiments/runs/<RunId>/ and writes operator.json next to
       them (configuration, times, health). The harness never sees operator.json.

  Ends by returning the stack to healthy (no defects).

.EXAMPLE
  ./scripts/detection-experiment.ps1 -Runs 'A=','B=D2','C=D5','D='
#>
param(
  # RunId=comma-separated defect IDs (empty = healthy).
  [string[]]$Runs = @('A=', 'B=D2', 'C=D5', 'D=')
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$api = 'http://localhost:4000'
$outRoot = Join-Path $root 'experiments/runs'
New-Item -ItemType Directory -Force $outRoot | Out-Null

function Wait-Healthy {
  for ($i = 0; $i -lt 90; $i++) {
    try {
      $h = Invoke-RestMethod "$api/api/health" -TimeoutSec 2
      $f = Invoke-WebRequest http://localhost:4010/incidents -UseBasicParsing -TimeoutSec 3
      if ($h.status -eq 'ok' -and $h.simulator -eq 'connected' -and $h.video -eq 'up' -and $f.StatusCode -eq 200) { return $h }
    } catch {}
    Start-Sleep 2
  }
  throw 'stack did not become healthy'
}

function Reset-Environment {
  Invoke-RestMethod -Method Delete "$api/api/control/fault" | Out-Null
  Invoke-RestMethod -Method Post "$api/api/control/sim" -ContentType 'application/json' -Body '{"action":"reset"}' | Out-Null
  Invoke-RestMethod -Method Post "$api/api/control/sim" -ContentType 'application/json' -Body '{"action":"start"}' | Out-Null
}

function Set-ProductDefects([string]$ids) {
  Push-Location $root
  try {
    if ($ids) { $env:PRODUCT_DEFECTS = $ids } else { Remove-Item Env:PRODUCT_DEFECTS -ErrorAction SilentlyContinue }
    # Docker writes progress to stderr; Windows PowerShell 5.1 would treat that as an error.
    $ErrorActionPreference = 'Continue'
    docker compose up -d backend frontend 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "docker compose failed ($LASTEXITCODE)" }
  } finally {
    # The switch must never reach the test runner's environment.
    Remove-Item Env:PRODUCT_DEFECTS -ErrorAction SilentlyContinue
    Pop-Location
  }
}

foreach ($spec in $Runs) {
  $runId, $ids = $spec -split '=', 2
  $ids = if ($ids) { $ids.Trim() } else { '' }
  $label = if ($ids) { "defects ON: $ids" } else { 'all defects OFF' }
  Write-Host "=== Run $runId ($label)"

  Set-ProductDefects $ids
  Wait-Healthy | Out-Null
  Reset-Environment
  Start-Sleep 5   # let the simulator publish a few ticks after the restart
  $health = Wait-Healthy

  $started = (Get-Date).ToUniversalTime().ToString('o')
  Push-Location (Join-Path $root 'e2e')
  if (Test-Path env:PRODUCT_DEFECTS) { throw 'defect switch leaked into the test environment' }
  $ErrorActionPreference = 'Continue'
  npm run baseline 2>&1 | Out-Null
  $exit = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  Pop-Location
  $finished = (Get-Date).ToUniversalTime().ToString('o')

  $dest = Join-Path $outRoot $runId
  if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
  Copy-Item -Recurse (Join-Path $root 'e2e/reports') $dest
  [ordered]@{
    runId = $runId
    operatorConfiguration = $label
    productDefects = $ids
    environment = 'normal (faults cleared, simulator reset and started before the run)'
    healthBeforeRun = $health
    startedAt = $started
    finishedAt = $finished
    suiteExitCode = $exit
  } | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $dest 'operator.json') -Encoding utf8
  Write-Host "    exit $exit -> $dest"
}

# Back to healthy.
Set-ProductDefects ''
Wait-Healthy | Out-Null
Reset-Environment
Write-Host '=== Stack returned to healthy (no defects, faults cleared, simulator restarted)'
