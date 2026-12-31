#!/usr/bin/env bash
# Render the final 1080x1920 video. Usage: scripts/render.sh out/IMG_0936_edit.mp4 [--guides]
set -euo pipefail
cd "$(dirname "$0")/.."
props='{"guides":false}'; [ "${2:-}" = "--guides" ] && props='{"guides":true}'
browser=()
shell=$(find /opt/pw-browsers -type f -name chrome-headless-shell 2>/dev/null | head -1 || true)
[ -n "$shell" ] && browser=(--browser-executable="$shell")
npx remotion render src/index.ts Edit "$1" --codec=h264 --crf="${CRF:-18}" --concurrency=4 --props="$props" --log=error ${browser[@]+"${browser[@]}"}
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,avg_frame_rate:format=duration -of default=nw=1 "$1"
