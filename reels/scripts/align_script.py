#!/usr/bin/env python3
"""WhisperX forced alignment: known script + voice -> exact word timings.

Use this instead of transcription when you already have the script (e.g. CosyVoice
narration): captions keep your exact words, no misheard spellings.

Usage (WhisperX venv):
  python3 scripts/align_script.py voice.wav voice.segments.json captions.json [--lang ko]

voice.segments.json comes from `cosyvoice_tts.py --lines`: [{text, start, end}, ...] in seconds.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("segments")
    ap.add_argument("out")
    ap.add_argument("--lang", default="ko")
    ap.add_argument("--device", default="cpu")
    args = ap.parse_args()

    import whisperx  # noqa: E402

    segments = json.load(open(args.segments, encoding="utf-8"))
    audio = whisperx.load_audio(args.audio)
    model, meta = whisperx.load_align_model(language_code=args.lang, device=args.device)
    result = whisperx.align(
        [{"text": s["text"], "start": s["start"], "end": s["end"]} for s in segments],
        model, meta, audio, args.device, return_char_alignments=False,
    )
    tmp = Path(args.out).with_suffix(".whisperx.json")
    json.dump(result, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
    here = Path(__file__).resolve().parent
    subprocess.run([sys.executable, str(here / "whisperx_to_captions.py"), str(tmp), args.out], check=True)


if __name__ == "__main__":
    main()
