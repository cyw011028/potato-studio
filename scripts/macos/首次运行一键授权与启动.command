#!/usr/bin/env bash
cd "$(dirname "$0")"
echo "=== Zaojing Studio macOS 首次启动与解除隔离 ==="
if [ -d "Zaojing Studio.app" ]; then
  xattr -cr "Zaojing Studio.app" 2>/dev/null || true
  chmod +x "Zaojing Studio.app/Contents/MacOS/ZaojingStudio" "Zaojing Studio.app/Contents/Resources/scripts/"*.sh 2>/dev/null || true
  "Zaojing Studio.app/Contents/Resources/scripts/start-mac.sh"
else
  echo "请先解压 Zaojing-Studio-macOS.tar.gz 得到 Zaojing Studio.app 后再双击运行。"
fi
