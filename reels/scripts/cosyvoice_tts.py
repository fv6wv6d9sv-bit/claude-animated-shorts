#!/usr/bin/env python3
"""CosyVoice 2: script text -> narration wav (Korean by default).

Run with the CosyVoice venv's python (see README-KO.md, step 5):
  $COSYVOICE_DIR/.venv/bin/python scripts/cosyvoice_tts.py script.txt voice.wav
  $COSYVOICE_DIR/.venv/bin/python scripts/cosyvoice_tts.py "안녕하세요" voice.wav --lang ko

--prompt-wav is the voice to speak in: 5-15 s of clean speech. Default is the sample
voice that ships with CosyVoice. Use your own recording, or one you have the speaker's
consent for. Never clone a voice without the person's permission.
"""
import argparse
import os
import sys
from pathlib import Path

LANG_TAGS = {"ko": "<|ko|>", "en": "<|en|>", "ja": "<|ja|>", "zh": "<|zh|>", "yue": "<|yue|>"}


def split_sentences(text: str) -> list[str]:
    import re
    parts = [p.strip() for p in re.split(r"(?<=[.?!。？！])\s+", text) if p.strip()]
    return parts or [text]


def max_seconds(text: str) -> float:
    # Korean TTS runs ~5-7 syllables/s; allow a slow read plus a little slack.
    n = sum(1 for ch in text if not ch.isspace() and ch not in ",.?!")
    return n * 0.24 + 1.2


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("text", help="script text, or a path to a .txt file")
    ap.add_argument("out", help="output .wav")
    ap.add_argument("--lang", default="ko", choices=sorted(LANG_TAGS))
    ap.add_argument("--prompt-wav", help="reference voice wav (default: CosyVoice sample)")
    ap.add_argument("--cosyvoice-dir", default=os.environ.get("COSYVOICE_DIR", str(Path.home() / "tools/CosyVoice")))
    ap.add_argument("--model", default="pretrained_models/CosyVoice2-0.5B")
    ap.add_argument("--lines", action="store_true",
                    help="one line = one segment; also writes <out>.segments.json with each line's start/end (s)")
    ap.add_argument("--retries", type=int, default=4, help="re-synthesise a sentence that runs too long")
    ap.add_argument("--gap", type=float, default=0.25, help="silence between lines in --lines mode (s)")
    args = ap.parse_args()

    root = Path(args.cosyvoice_dir).expanduser().resolve()
    sys.path[:0] = [str(root), str(root / "third_party/Matcha-TTS")]
    from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
    import torch  # noqa: E402
    import torchaudio  # noqa: E402

    raw = Path(args.text).read_text(encoding="utf-8") if Path(args.text).is_file() else args.text
    lines = [" ".join(l.split()) for l in raw.splitlines() if l.strip()] if args.lines else [" ".join(raw.split())]
    prompt = args.prompt_wav or str(root / "asset/zero_shot_prompt.wav")

    model = AutoModel(model_dir=str(root / args.model))
    sr = model.sample_rate
    gap = torch.zeros(1, int(sr * args.gap)) if args.lines else None
    parts, segments, t = [], [], 0.0
    for i, line in enumerate(lines):
        # Long inputs can make the model babble: speak one sentence at a time and
        # retry any sentence that comes out far longer than its text allows.
        pieces = []
        for sent in split_sentences(line):
            limit = max_seconds(sent)
            for attempt in range(args.retries + 1):
                torch.manual_seed(1234 + attempt)
                out = [o["tts_speech"] for o in model.inference_cross_lingual(LANG_TAGS[args.lang] + sent, prompt, stream=False)]
                w = torch.cat(out, dim=1)
                if w.shape[1] / sr <= limit:
                    break
                print(f"  retry {attempt + 1}: {w.shape[1] / sr:.1f} s > {limit:.1f} s  {sent}")
            pieces.append(w)
            pieces.append(torch.zeros(1, int(sr * 0.08)))
        wav = torch.cat(pieces[:-1], dim=1)
        if gap is not None and i > 0:
            parts.append(gap)
            t += args.gap
        parts.append(wav)
        segments.append({"text": line, "start": round(t, 3), "end": round(t + wav.shape[1] / sr, 3)})
        t += wav.shape[1] / sr
        print(f"[{i + 1}/{len(lines)}] {wav.shape[1] / sr:.1f} s  {line}")
    full = torch.cat(parts, dim=1)
    torchaudio.save(args.out, full, sr)
    if args.lines:
        import json
        seg_path = str(Path(args.out).with_suffix("")) + ".segments.json"
        json.dump(segments, open(seg_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"segments -> {seg_path}")
    print(f"{args.out}: {full.shape[1] / sr:.1f} s")


if __name__ == "__main__":
    main()
