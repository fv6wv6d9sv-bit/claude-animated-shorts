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


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("text", help="script text, or a path to a .txt file")
    ap.add_argument("out", help="output .wav")
    ap.add_argument("--lang", default="ko", choices=sorted(LANG_TAGS))
    ap.add_argument("--prompt-wav", help="reference voice wav (default: CosyVoice sample)")
    ap.add_argument("--cosyvoice-dir", default=os.environ.get("COSYVOICE_DIR", str(Path.home() / "tools/CosyVoice")))
    ap.add_argument("--model", default="pretrained_models/CosyVoice2-0.5B")
    args = ap.parse_args()

    root = Path(args.cosyvoice_dir).expanduser().resolve()
    sys.path[:0] = [str(root), str(root / "third_party/Matcha-TTS")]
    from cosyvoice.cli.cosyvoice import AutoModel  # noqa: E402
    import torch  # noqa: E402
    import torchaudio  # noqa: E402

    text = Path(args.text).read_text(encoding="utf-8") if Path(args.text).is_file() else args.text
    text = " ".join(text.split())
    prompt = args.prompt_wav or str(root / "asset/zero_shot_prompt.wav")

    model = AutoModel(model_dir=str(root / args.model))
    chunks = [
        out["tts_speech"]
        for out in model.inference_cross_lingual(LANG_TAGS[args.lang] + text, prompt, stream=False)
    ]
    wav = torch.cat(chunks, dim=1)
    torchaudio.save(args.out, wav, model.sample_rate)
    print(f"{args.out}: {wav.shape[1] / model.sample_rate:.1f} s")


if __name__ == "__main__":
    main()
