#!/usr/bin/env bash
# WhisperX: speech -> word-timed subtitles (.srt/.json) -> Remotion captions.json
# Usage: scripts/subtitles.sh <video-or-audio> [language=ko] [outdir=subs]
# Env:   WHISPERX_MODEL (default small; large-v3 is best but slow on CPU)
#        WHISPERX_DEVICE (default: cuda if available, else cpu)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="${1:?video.mp4 or voice.wav}"
lang="${2:-ko}"
out="${3:-subs}"
model="${WHISPERX_MODEL:-small}"

if [ -z "${WHISPERX_DEVICE:-}" ]; then
  if command -v nvidia-smi >/dev/null 2>&1; then WHISPERX_DEVICE=cuda; else WHISPERX_DEVICE=cpu; fi
fi
compute=float16
[ "$WHISPERX_DEVICE" = cpu ] && compute=int8

whisperx "$src" --language "$lang" --model "$model" \
  --device "$WHISPERX_DEVICE" --compute_type "$compute" \
  --output_format all --output_dir "$out"

base="$(basename "${src%.*}")"
python3 "$here/whisperx_to_captions.py" "$out/$base.json" "$out/$base.captions.json"
echo "SRT:      $out/$base.srt"
echo "Captions: $out/$base.captions.json"
