#!/usr/bin/env bash
cd "$(dirname "$0")"
echo "=== Potato Studio macOS 首次启动与解除隔离 ==="
if [ -d "Potato Studio.app" ]; then
  xattr -cr "Potato Studio.app" 2>/dev/null || true
  chmod +x "Potato Studio.app/Contents/MacOS/PotatoStudio" "Potato Studio.app/Contents/Resources/scripts/"*.sh 2>/dev/null || true
  "Potato Studio.app/Contents/Resources/scripts/start-mac.sh"
else
  echo "请先解压 Potato-Studio-v1.9.2-macOS-Universal.tar.gz 得到 Potato Studio.app 后再双击运行。"
fi
