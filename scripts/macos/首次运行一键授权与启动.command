#!/usr/bin/env bash
cd "$(dirname "$0")"
echo "=== 造境工坊 macOS 首次启动与解除隔离 ==="
if [ -d "造境工坊.app" ]; then
  xattr -cr "造境工坊.app" 2>/dev/null || true
  chmod +x "造境工坊.app/Contents/MacOS/ZaojingStudio" "造境工坊.app/Contents/Resources/scripts/"*.sh 2>/dev/null || true
  "造境工坊.app/Contents/Resources/scripts/start-mac.sh"
else
  echo "请先解压 Zaojing-Studio-macOS.tar.gz 得到 造境工坊.app 后再双击运行。"
fi
