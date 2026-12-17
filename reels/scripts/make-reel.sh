#!/usr/bin/env bash
# Whole pipeline: (voice) + (clip) -> 9:16 -> WhisperX captions -> Remotion render.
#
# Usage:
#   scripts/make-reel.sh --audio voice.wav [--video clip.mp4] [--lang ko] [--out out/reel.mp4]
#   scripts/make-reel.sh --video clip.mp4  [--lang ko]          # clip's own sound is transcribed
#
# A landscape --video is cropped to 9:16 first (FFmpeg). Captions come from --audio when given,
# else from the video's sound. Files go to public/reel/, then `npx remotion render Reel`.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$here")"
audio="" video="" lang="ko" out="out/reel.mp4"
while [ $# -gt 0 ]; do
  case "$1" in
    --audio) audio="$(realpath "$2")"; shift 2;;
    --video) video="$(realpath "$2")"; shift 2;;
    --lang)  lang="$2"; shift 2;;
    --out)   out="$2"; shift 2;;
    *) echo "unknown option $1"; exit 1;;
  esac
done
[ -n "$audio$video" ] || { echo "need --audio and/or --video"; exit 1; }

cd "$root"
rm -rf public/reel && mkdir -p public/reel subs

vname=null aname=null
if [ -n "$video" ]; then
  read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$video" | tr x ' ')
  if [ "$w" -gt "$h" ]; then
    echo "== FFmpeg: ${w}x${h} -> 1080x1920"
    "$here/to-916.sh" "$video" public/reel/video.mp4
  else
    ffmpeg -y -v error -i "$video" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -c:a copy public/reel/video.mp4
  fi
  vname='"video.mp4"'
fi
if [ -n "$audio" ]; then
  ffmpeg -y -v error -i "$audio" -ar 48000 public/reel/voice.wav
  aname='"voice.wav"'
  speech=public/reel/voice.wav
else
  speech=public/reel/video.mp4
fi

echo "== WhisperX ($lang)"
"$here/subtitles.sh" "$speech" "$lang" subs
base="$(basename "${speech%.*}")"
cp "subs/$base.captions.json" public/reel/captions.json

dur_s="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$speech")"
dur_ms="$(python3 -c "print(round($dur_s*1000))")"
printf '{"durationMs": %s, "video": %s, "audio": %s}\n' "$dur_ms" "$vname" "$aname" > public/reel/reel.json

echo "== Remotion render -> $out"
npx remotion render src/index.ts Reel "$out" --codec h264 --crf 18
echo "Done: $root/$out"
