param([switch]$NoBrowser, [switch]$KeepAlive)
$ErrorActionPreference = 'Continue'
$ScriptDir = $PSScriptRoot
$Root = (Resolve-Path (Join-Path $ScriptDir '..\..')).Path
if (-not (Test-Path (Join-Path $Root 'services\web\index.mjs'))) {
  $Root = (Resolve-Path (Join-Path $ScriptDir '..')).Path
}

$LogDir = Join-Path $Root 'logs'
$DataDir = Join-Path $Root 'data'
$ExportsDir = Join-Path $Root 'exports'
$VenvDir = Join-Path $DataDir 'venv'
foreach ($d in @($LogDir, $DataDir, $ExportsDir, "$DataDir\agent-state", "$DataDir\license", "$DataDir\pool", "$DataDir\protocol", "$DataDir\publisher", "$DataDir\tts", "$DataDir\pipeline", "$DataDir\skills")) {
  New-Item -ItemType Directory -Force -Path $d | Out-Null
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$PyCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PyCmd) { $PyCmd = Get-Command py -ErrorAction SilentlyContinue }
if (-not $NodeCmd) {
  Write-Host '[Error] Node.js (>=20) not found in PATH. Download from https://nodejs.org' -ForegroundColor Red
  exit 1
}
if (-not $PyCmd) {
  Write-Host '[Error] Python (>=3.10) not found in PATH. Download from https://www.python.org' -ForegroundColor Red
  exit 1
}
$NodeExe = $NodeCmd.Source
$PySys = $PyCmd.Source
$FfmpegCmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
$FfmpegBin = if ($FfmpegCmd) { $FfmpegCmd.Source } else { '' }

# Auto-create isolated local Python venv on first run if fastapi is missing
$PyExe = Join-Path $VenvDir 'Scripts\python.exe'
$NeedPyDeps = $false
if (Test-Path $PyExe) {
  & $PyExe -c "import fastapi, uvicorn, httpx" 2>$null
  if ($LASTEXITCODE -ne 0) { $NeedPyDeps = $true }
} else {
  & $PySys -c "import fastapi, uvicorn, httpx" 2>$null
  if ($LASTEXITCODE -eq 0) {
    $PyExe = $PySys
  } else {
    $NeedPyDeps = $true
  }
}
if ($NeedPyDeps) {
  Write-Host '[Setup] First run: creating local Python venv and installing requirements.txt ...' -ForegroundColor Cyan
  if (-not (Test-Path $PyExe)) {
    & $PySys -m venv $VenvDir
  }
  $PipExe = Join-Path $VenvDir 'Scripts\pip.exe'
  $ReqFile = Join-Path $Root 'requirements.txt'
  if (Test-Path $PipExe) {
    & $PipExe install --upgrade pip -q 2>$null
    & $PipExe install -r $ReqFile
  }
  $PyExe = Join-Path $VenvDir 'Scripts\python.exe'
}

if (-not (Test-Path (Join-Path $Root 'apps\web\dist\index.html'))) {
  Write-Host '[Setup] Prebuilt frontend not found: running npm install && npm run build ...' -ForegroundColor Cyan
  Push-Location $Root
  npm install
  Push-Location (Join-Path $Root 'apps\web')
  npm run build
  Pop-Location
  Pop-Location
}

function Test-PortOpen($Port) {
  try {
    $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return ($null -ne $c)
  } catch { return $false }
}

function Start-Svc($Name, $Port, $Exe, $ArgsList, $EnvMap) {
  if (Test-PortOpen $Port) {
    Write-Host "  [OK] $Name (:$Port already running)"
    return
  }
  Write-Host "  Starting $Name (:$Port) ..."
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $Exe
  $psi.Arguments = ($ArgsList -join ' ')
  $psi.WorkingDirectory = $Root
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  foreach ($k in $EnvMap.Keys) { $psi.EnvironmentVariables[$k] = [string]$EnvMap[$k] }
  $p = [System.Diagnostics.Process]::Start($psi)
  $outPath = Join-Path $LogDir "$Name.out.log"
  $errPath = Join-Path $LogDir "$Name.err.log"
  $null = [System.Threading.Tasks.Task]::Run([Action]{ try { $t = $p.StandardOutput.ReadToEnd(); if ($t) { Set-Content -Path $outPath -Value $t -Encoding UTF8 } } catch {} })
  $null = [System.Threading.Tasks.Task]::Run([Action]{ try { $t = $p.StandardError.ReadToEnd(); if ($t) { Set-Content -Path $errPath -Value $t -Encoding UTF8 } } catch {} })
}

Write-Host "[1/3] Starting Zaojing Studio local 10-service cluster (logs: $LogDir)"
Start-Svc 'license'   27373 $NodeExe @('services\license\index.mjs') @{ MC_LICENSE_CLIENT_PORT='27373'; MC_LICENSE_DIR="$DataDir\license" }
Start-Svc 'agent'     27371 $NodeExe @('services\agent\index.mjs')   @{ PORT='27371'; CANVAS_AGENT_TOKEN='potato-agent-local-token'; CANVAS_STATE_DIR="$DataDir\agent-state" }
Start-Svc 'merge'     27372 $NodeExe @('services\merge\index.mjs')   @{ MERGE_PORT='27372'; POTATO_FFMPEG_BIN=$FfmpegBin }
Start-Svc 'pool'      28610 $PyExe   @('services\pool\index.py')     @{ POOL_PORT='28610'; MUSE2API_HOME="$DataDir\pool"; MUSE2API_KEY='potato-pool-local-key'; MUSE2API_PUBLIC_BASE='http://127.0.0.1:28610'; MUSE_ACCOUNT_CAP='50'; PYTHONUTF8='1' }
Start-Svc 'protocol'  28611 $PyExe   @('services\protocol\index.py') @{ MC_PROTOCOL_PORT='28611'; MC_PROTOCOL_DATA="$DataDir\protocol"; MUSE2API_KEY='potato-pool-local-key'; PYTHONUTF8='1' }
Start-Svc 'publisher' 28612 $PyExe   @('services\publisher\index.py') @{ MC_PUBLISHER_PORT='28612'; MC_PUBLISHER_DATA="$DataDir\publisher"; MC_PUBLISHER_KEY='potato-pub-local-key'; PUBLISH_LIVE='1'; PYTHONUTF8='1' }
Start-Svc 'prompts'   27381 $NodeExe @('services\prompts\index.mjs') @{ PROMPTS_PORT='27381'; PROMPTS_DATA="$Root\data\prompts" }
Start-Svc 'tts'       28613 $PyExe   @('services\tts\index.py')      @{ MC_TTS_PORT='28613'; MC_TTS_DATA="$DataDir\tts"; PYTHONUTF8='1' }
Start-Svc 'pipeline'  27380 $NodeExe @('services\pipeline\index.mjs') @{ PIPELINE_PORT='27380'; PIPELINE_DATA="$DataDir\pipeline"; SKILLS_DIR="$DataDir\skills"; POOL_URL='http://127.0.0.1:28610'; MUSE2API_KEY='potato-pool-local-key'; TTS_URL='http://127.0.0.1:28613'; MERGE_URL='http://127.0.0.1:27372'; PUBLISHER_URL='http://127.0.0.1:28612'; MC_PUBLISHER_KEY='potato-pub-local-key' }
Start-Svc 'web'       3100  $NodeExe @('services\web\index.mjs')     @{ PORT='3100'; POTATO_EXPORTS_DIR=$ExportsDir; POTATO_FFMPEG_BIN=$FfmpegBin; AGENT_PORT='27371'; MERGE_PORT='27372'; MC_LICENSE_CLIENT_PORT='27373'; PIPELINE_PORT='27380'; PROMPTS_PORT='27381'; POOL_PORT='28610'; MC_PROTOCOL_PORT='28611'; PUBLISHER_PORT='28612'; MC_TTS_PORT='28613' }

Write-Host '[2/3] Waiting for Zaojing Studio gateway http://127.0.0.1:3100 ...'
for ($i = 0; $i -lt 45; $i++) {
  try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3100/health' -TimeoutSec 2 -UseBasicParsing
    if ($r.StatusCode -eq 200) { break }
  } catch {}
  Start-Sleep -Seconds 1
}

Write-Host '[3/3] Zaojing Studio is ready: http://127.0.0.1:3100' -ForegroundColor Green
if (-not $NoBrowser) {
  $NativeExe = Join-Path $Root 'Zaojing Studio.exe'
  if (Test-Path $NativeExe) {
    Start-Process $NativeExe -ArgumentList @('http://127.0.0.1:3100')
  } else {
    $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($chrome) {
      Start-Process $chrome -ArgumentList @('--app=http://127.0.0.1:3100', '--proxy-bypass-list=localhost;127.0.0.1;<local>', '--window-size=1440,920')
    } else {
      Start-Process 'http://127.0.0.1:3100'
    }
  }
}
if ($KeepAlive) {
  Write-Host 'KeepAlive mode active. Press Ctrl+C to stop.'
  while ($true) { Start-Sleep -Seconds 30 }
}
