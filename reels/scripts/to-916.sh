#!/usr/bin/env bash
# FFmpeg: crop a landscape clip to a 9:16 reel (1080x1920), sound unchanged.
# Usage: scripts/to-916.sh input.mp4 output.mp4
set -euo pipefail
in="${1:?input.mp4}"
out="${2:?output.mp4}"
ffmpeg -y -i "$in" -vf "crop=ih*9/16:ih,scale=1080:1920" -c:a copy "$out"
