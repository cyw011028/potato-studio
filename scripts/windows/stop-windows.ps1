$ports = @(3100, 27371, 27372, 27373, 27380, 27381, 28610, 28611, 28612, 28613)
$stopped = 0
foreach ($p in $ports) {
  $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    try {
      Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
      $stopped++
    } catch {}
  }
}
Write-Host "Zaojing Studio: stopped $stopped local service listener(s)." -ForegroundColor Green
