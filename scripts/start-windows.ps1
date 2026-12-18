param([switch]$NoBrowser, [switch]$KeepAlive)
& (Join-Path $PSScriptRoot 'windows\start-windows.ps1') -NoBrowser:$NoBrowser -KeepAlive:$KeepAlive
