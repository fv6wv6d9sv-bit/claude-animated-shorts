#!/usr/bin/env python3
"""Build FactShort scenes.json from a scene spec + voice timings.

Usage: python3 scripts/auto_scenes.py spec.json voice.segments.json captions.json scenes.json

spec.json: one entry per script line (same order as script.txt):
  [{"title": "#1 ...", "colors": ["#hex", "#hex"],
    "items": [{"emoji": "🍌", "word": "바나나"}, {"emoji": "🍓", "word": "딸기", "cross": true}]}]
Each item appears when the first word containing `word` is spoken in that line
(searched in captions.json inside the line's time range). Items that already
have `at` (seconds) keep it. No match: 0.3 s after the line starts.
"""
import json
import sys


def main(spec_p: str, seg_p: str, cap_p: str, out_p: str) -> None:
    spec = json.load(open(spec_p, encoding="utf-8"))
    segs = json.load(open(seg_p, encoding="utf-8"))
    caps = json.load(open(cap_p, encoding="utf-8"))
    if len(spec) != len(segs):
        sys.exit(f"spec has {len(spec)} scenes but the script has {len(segs)} lines")

    scenes = []
    for i, (sc, seg) in enumerate(zip(spec, segs)):
        start = 0.0 if i == 0 else seg["start"]
        lo, hi = seg["start"] * 1000 - 50, seg["end"] * 1000 + 50
        words = [c for c in caps if lo <= c["startMs"] <= hi]
        items = []
        for it in sc.get("items", []):
            at = it.get("at")
            if at is None:
                key = it.get("word", "")
                hit = next((w for w in words if key and key in w["text"]), None)
                at = hit["startMs"] / 1000 if hit else seg["start"] + 0.3
                if not hit:
                    print(f"scene {i + 1}: word '{key}' not found, using line start", file=sys.stderr)
            items.append({"emoji": it["emoji"], "at": round(at, 3), **({"cross": True} if it.get("cross") else {})})
        scenes.append({"start": round(start, 3), "end": seg["end"], "title": sc["title"],
                       "colors": sc["colors"], "items": items})
    json.dump(scenes, open(out_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(scenes)} scenes -> {out_p}")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
