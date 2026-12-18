#!/usr/bin/env bash
cd "$(dirname "$0")"
if [ -x "造境工坊.app/Contents/Resources/scripts/stop-mac.sh" ]; then
  "造境工坊.app/Contents/Resources/scripts/stop-mac.sh"
else
  for p in 3100 27371 27372 27373 27380 27381 28610 28611 28612 28613; do
    pids="$(lsof -tiTCP:"$p" -sTCP:LISTEN 2>/dev/null || true)"
    [ -n "$pids" ] && kill $pids 2>/dev/null || true
  done
  echo "造境工坊: all local services stopped."
fi
