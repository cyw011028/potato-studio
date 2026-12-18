$services = @(
  @{ Port=3100;  Name='Web Gateway' },
  @{ Port=27371; Name='Canvas Agent (35 MCP)' },
  @{ Port=27372; Name='FFmpeg Merge/Export' },
  @{ Port=27373; Name='Local License' },
  @{ Port=27380; Name='Auto Comic Pipeline' },
  @{ Port=27381; Name='1747 Prompt Hub' },
  @{ Port=28610; Name='Local Pool API' },
  @{ Port=28611; Name='Protocol Adapter' },
  @{ Port=28612; Name='Publisher & Analytics' },
  @{ Port=28613; Name='Edge-TTS Voice' }
)
$up = 0
Write-Host '=== Zaojing Studio (Windows) Service Health ==='
foreach ($s in $services) {
  $ok = $null -ne (Get-NetTCPConnection -LocalPort $s.Port -State Listen -ErrorAction SilentlyContinue)
  if ($ok) {
    Write-Host ("  [UP]   :{0,-5} {1}" -f $s.Port, $s.Name) -ForegroundColor Green
    $up++
  } else {
    Write-Host ("  [DOWN] :{0,-5} {1}" -f $s.Port, $s.Name) -ForegroundColor DarkGray
  }
}
Write-Host ("Online: {0}/10" -f $up)
