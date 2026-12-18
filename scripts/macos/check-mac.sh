#!/usr/bin/env bash
echo "=== Zaojing Studio (macOS) Service Health ==="
up=0
for pair in "3100:Web Gateway" "27371:Canvas Agent" "27372:FFmpeg Merge" "27373:License" "27380:Pipeline" "27381:Prompts" "28610:Pool API" "28611:Protocol" "28612:Publisher" "28613:Edge-TTS"; do
  p="${pair%%:*}"; n="${pair##*:}"
  if lsof -nP -iTCP:"$p" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "  [UP]   :$p  $n"
    up=$((up + 1))
  else
    echo "  [DOWN] :$p  $n"
  fi
done
echo "Online: $up/10"
