#!/usr/bin/env bash
for p in 3100 27371 27372 27373 27380 27381 28610 28611 28612 28613; do
  pids="$(lsof -tiTCP:"$p" -sTCP:LISTEN 2>/dev/null || true)"
  if [ -n "$pids" ]; then
    kill $pids 2>/dev/null || true
  fi
done
echo "Zaojing Studio: all local services stopped."
