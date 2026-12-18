param([switch]$NoBrowser, [switch]$KeepAlive)
$ErrorActionPreference = 'Continue'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$LogDir = Join-Path $Root 'logs'
$DataDir = Join-Path $Root 'data'
New-Item -ItemType Directory -Force -Path $LogDir, $DataDir | Out-Null

$NodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
$PyExe = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $NodeExe) { Write-Error 'Node.js (>=20) not found in PATH. Please install Node.js 20+ first.'; exit 1 }
if (-not $PyExe) { Write-Error 'Python (>=3.10) not found in PATH. Please install Python 3.10+ first.'; exit 1 }

if (-not (Test-Path (Join-Path $Root 'apps\web\dist\index.html'))) {
  Write-Host '[0/3] First run detected: building frontend...'
  Push-Location (Join-Path $Root 'apps\web')
  npm run build
  Pop-Location
}

function Start-Bg($Name, $Exe, $ArgsList, $WorkDir) {
  $out = Join-Path $LogDir "$Name.out.log"
  $err = Join-Path $LogDir "$Name.err.log"
  Write-Host "  Starting $Name ..."
  Start-Process -FilePath $Exe -ArgumentList $ArgsList -WorkingDirectory $WorkDir -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err | Out-Null
}

Write-Host "[1/3] Starting Potato Studio local 10-service cluster (logs: $LogDir)"
Start-Bg 'license'   $NodeExe @('index.mjs') (Join-Path $Root 'services\license')
Start-Bg 'agent'     $NodeExe @('index.mjs') (Join-Path $Root 'services\agent')
Start-Bg 'merge'     $NodeExe @('index.mjs') (Join-Path $Root 'services\merge')
Start-Bg 'pool'      $PyExe   @('index.py')  (Join-Path $Root 'services\pool')
Start-Bg 'protocol'  $PyExe   @('index.py')  (Join-Path $Root 'services\protocol')
Start-Bg 'publisher' $PyExe   @('index.py')  (Join-Path $Root 'services\publisher')
Start-Bg 'prompts'   $NodeExe @('index.mjs') (Join-Path $Root 'services\prompts')
Start-Bg 'tts'       $PyExe   @('index.py')  (Join-Path $Root 'services\tts')
Start-Bg 'pipeline'  $NodeExe @('index.mjs') (Join-Path $Root 'services\pipeline')
Start-Bg 'web'       $NodeExe @('index.mjs') (Join-Path $Root 'services\web')

Write-Host '[2/3] Waiting for Potato Studio gateway http://localhost:3100 ...'
for ($i = 0; $i -lt 45; $i++) {
  try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3100/health' -TimeoutSec 2 -UseBasicParsing
    if ($r.StatusCode -eq 200) { break }
  } catch {}
  Start-Sleep -Seconds 1
}
Write-Host '[3/3] Potato Studio is ready: http://localhost:3100'
if (-not $NoBrowser) {
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($chrome) {
    Start-Process $chrome -ArgumentList @('--app=http://localhost:3100', '--proxy-bypass-list=localhost;127.0.0.1;<local>')
  } else {
    Start-Process 'http://localhost:3100'
  }
}
if ($KeepAlive) {
  Write-Host 'KeepAlive mode active. Press Ctrl+C to stop.'
  while ($true) { Start-Sleep -Seconds 30 }
}
