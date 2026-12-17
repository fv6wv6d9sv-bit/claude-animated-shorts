#!/usr/bin/env bash
# "몰랐던 사실" YouTube Short in one go: script lines -> CosyVoice -> WhisperX alignment -> Remotion.
#
# Usage: scripts/make-short.sh script.txt scenes.json|spec.json [out/short.mp4]
#   script.txt   one narration line per scene
#   scenes.json  Scene[] for src/FactShort.tsx. Times are seconds on the voice clock;
#                run once, read public/short/voice.segments.json + captions.json, then set
#                each scene's start/end and each emoji's `at` to the word it belongs to.
#   spec.json    easier: titles, colours and emoji with a trigger `word` per line;
#                times are filled in from the voice (scripts/auto_scenes.py). Use a name ending in .spec.json.
# Needs: WhisperX venv active, CosyVoice at $COSYVOICE_DIR (default ~/tools/CosyVoice).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$here")"
script="$(realpath "${1:?script.txt}")"
scenes="$(realpath "${2:?scenes.json}")"
out="${3:-out/short.mp4}"
cv="${COSYVOICE_DIR:-$HOME/tools/CosyVoice}"

cd "$root"
mkdir -p public/short
echo "== CosyVoice"
"$cv/.venv/bin/python" "$here/cosyvoice_tts.py" "$script" public/short/voice.wav --lines --cosyvoice-dir "$cv"
echo "== WhisperX alignment"
python3 "$here/align_script.py" public/short/voice.wav public/short/voice.segments.json public/short/captions.json
if [[ "$scenes" == *.spec.json ]]; then
  python3 "$here/auto_scenes.py" "$scenes" public/short/voice.segments.json public/short/captions.json public/short/scenes.json
else
  cp "$scenes" public/short/scenes.json
fi
echo "== Remotion render -> $out"
npx remotion render src/index.ts FactShort "$out" --codec h264 --crf 18
echo "== FFmpeg loudness -> -14 LUFS (YouTube)"
ffmpeg -y -v error -i "$out" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k "${out%.mp4}.yt.mp4"
mv "${out%.mp4}.yt.mp4" "$out"
echo "Done: $root/$out"
