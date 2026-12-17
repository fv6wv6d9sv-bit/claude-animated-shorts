#!/usr/bin/env python3
"""Turn a WhisperX JSON (word timings) into Remotion captions.

Usage: python3 scripts/whisperx_to_captions.py subs/voice.json public/reel/captions.json

Writes the @remotion/captions `Caption[]` format: one entry per word,
text with a leading space (TikTok-style pages split on that space).
Words WhisperX could not align (no start/end, e.g. numbers) borrow the
neighbouring times so no word is lost.
"""
import json
import sys


def main(src: str, dst: str) -> None:
    data = json.load(open(src, encoding="utf-8"))
    words = [w for seg in data.get("segments", []) for w in seg.get("words", [])]

    # Fill missing times from neighbours.
    for i, w in enumerate(words):
        if "start" not in w:
            prev_end = words[i - 1].get("end") if i > 0 else 0.0
            w["start"] = prev_end or 0.0
        if "end" not in w:
            nxt = next((x.get("start") for x in words[i + 1 :] if "start" in x), None)
            w["end"] = nxt if nxt is not None else w["start"] + 0.3

    captions = []
    for i, w in enumerate(words):
        text = w["word"].strip()
        if not text:
            continue
        start_ms = round(w["start"] * 1000)
        end_ms = max(start_ms + 1, round(w["end"] * 1000))
        captions.append(
            {
                "text": text if not captions else " " + text,
                "startMs": start_ms,
                "endMs": end_ms,
                "timestampMs": (start_ms + end_ms) // 2,
                "confidence": w.get("score"),
            }
        )

    json.dump(captions, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(captions)} words -> {dst}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
