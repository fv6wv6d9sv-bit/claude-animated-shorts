# reels — 클로드로 릴스 만드는 오픈소스 5종 세트

AINOW 가이드북 338화 「클로드로 영상 만드는 오픈소스 TOP 5」를 그대로 따라 만든 작업 폴더예요.

```
대본 ─▶ CosyVoice(목소리) ─▶ [Blender B컷] ─▶ Remotion(영상) ─▶ WhisperX(단어 자막) ─▶ FFmpeg(9:16·내보내기)
```

| 순위 | 도구 | 이 폴더에서 맡는 일 | 파일 |
|---|---|---|---|
| 1 | Remotion | 1080x1920 릴스 렌더, 단어마다 노란색으로 켜지는 큰 자막 | `src/Reel.tsx`, `src/Root.tsx` |
| 1+ | Remotion Skills | 클로드용 Remotion 매뉴얼 14개 | `.agents/skills/` (`.claude/skills`가 여기를 가리킴) |
| 2 | WhisperX | 말소리 → 단어 단위 타이밍 자막(.srt / captions.json) | `scripts/subtitles.sh`, `scripts/whisperx_to_captions.py` |
| 3 | FFmpeg | 가로 영상 → 9:16 자르기 | `scripts/to-916.sh` |
| 4 | MCP for Blender | 말로 시키는 3D 장면(B컷) | `.mcp.json` |
| 5 | CosyVoice | 대본 → 한국어 내레이션 | `scripts/cosyvoice_tts.py` |
| 전체 | 한 번에 | 위 단계를 이어서 릴스 한 편 | `scripts/make-reel.sh` |
| 쇼츠 | 「몰랐던 사실」 템플릿 | 대본 → 목소리 → 강제 정렬 자막 → 이모지 장면 | `scripts/make-short.sh`, `src/FactShort.tsx` |

## 설치 (내 컴퓨터에서 한 번)

이 폴더(`reels/`)에서 터미널을 열고 순서대로 하세요.

**1. Remotion** (Node 20.19+ 또는 22.13+)
```bash
npm install
```
Remotion Skills는 이미 `.agents/skills/`에 들어 있어요. 새로 받으려면 `npx skills add remotion-dev/skills`.

**2. FFmpeg**
```bash
brew install ffmpeg            # 맥
winget install Gyan.FFmpeg     # 윈도우
```

**3. WhisperX** (Python 3.10~3.13)
```bash
python3 -m venv ../.venv-whisperx
source ../.venv-whisperx/bin/activate        # 윈도우: ..\.venv-whisperx\Scripts\activate
pip install whisperx
python -c "import nltk; nltk.download('punkt_tab')"
```
처음 실행할 때 받아쓰기 모델을 내려받아요. 그래픽카드가 없으면 자동으로 CPU(int8)로 돌아요.

**4. MCP for Blender** (선택, 3D B컷이 필요할 때만)
1. blender.org에서 Blender를 설치하고, uv를 설치해요 (윈도우 `winget install astral-sh.uv`, 맥 `brew install uv`).
2. 애드온을 설치해요: `uvx mcp-for-blender install-addon`
3. Blender 3D 화면에서 `N` 키 → **MCP for Blender** 탭 → **Start MCP Server**.
4. 이 폴더에서 `claude`를 켜면 `.mcp.json`의 `blender` 서버를 쓸지 물어봐요. 허용하면 끝이에요.
   다른 폴더에서도 쓰려면: `claude mcp add blender uvx mcp-for-blender`

**5. CosyVoice** (5개 중 설치가 가장 무거워요: 모델 약 4.6 GB)
```bash
git clone --recursive https://github.com/FunAudioLLM/CosyVoice.git ~/tools/CosyVoice
cd ~/tools/CosyVoice
uv venv -p 3.10 .venv && source .venv/bin/activate
uv pip install "setuptools<81" wheel
uv pip install --no-build-isolation openai-whisper==20231117
uv pip install --index-strategy unsafe-best-match -r requirements.txt
python -c "from huggingface_hub import snapshot_download; snapshot_download('FunAudioLLM/CosyVoice2-0.5B', local_dir='pretrained_models/CosyVoice2-0.5B')"
```
설치 위치가 다르면 `export COSYVOICE_DIR=/설치/경로`.

## 릴스 한 편 만들기

```bash
# ① 대본 → 목소리 (CosyVoice)
~/tools/CosyVoice/.venv/bin/python scripts/cosyvoice_tts.py 대본.txt voice.wav

# ② 목소리 + 배경 영상 → 9:16 → 단어 자막 → 렌더 (FFmpeg + WhisperX + Remotion)
source ../.venv-whisperx/bin/activate
scripts/make-reel.sh --audio voice.wav --video 배경.mp4 --lang ko --out out/reel.mp4
```
- `--video`만 주면 영상 속 말소리로 자막을 만들어요.
- `--audio`만 주면 검은 배경에 자막만 나와요.
- 미리 보고 고치려면 `npm run dev` (Remotion Studio). 자막 모양은 `src/Reel.tsx`의 `CaptionPage`에 있어요.

## 유튜브 쇼츠 템플릿: 「몰랐던 사실」 (`FactShort`)

장면마다 그라데이션 배경, 제목 칩, 말에 맞춰 튀어나오는 큰 이모지, 단어 자막, 위쪽 진행 바가 들어가요. 촬영본이나 스톡 영상 없이 26초 쇼츠 한 편을 CPU에서 약 3분 만에 만들어요.

```bash
source ../.venv-whisperx/bin/activate
scripts/make-short.sh examples/fact-short/script.txt examples/fact-short/scenes.json out/short.mp4
```
- `script.txt`: 한 줄이 장면 하나예요.
- `scenes.json`: 장면별 제목, 색 두 개, 이모지와 이모지가 나오는 시각(초)이에요. 처음 한 번 돌린 뒤 `public/short/captions.json`의 단어 시각을 보고 맞추면 돼요. `"cross": true`를 넣으면 빨간 X가 그어져요.
- 이미 대본이 있으니 받아쓰기 대신 `scripts/align_script.py`(WhisperX 강제 정렬)로 대본 글자 그대로 자막을 만들어요.
- 마지막에 소리 크기를 유튜브 기준(-14 LUFS)으로 맞춰요.

## 따로 쓰기 (가이드북의 명령 그대로)

```bash
scripts/to-916.sh input.mp4 output.mp4               # = ffmpeg -i input.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" -c:a copy output.mp4
scripts/subtitles.sh video.mp4 ko                    # = whisperx video.mp4 --language ko --output_format srt (+ captions.json)
npx remotion render src/index.ts Reel out/reel.mp4   # public/reel/ 안의 파일로 렌더
```

## 클로드코드에 바로 붙여 넣는 문장

- `Remotion으로 1080x1920 세로 20초 영상 만들어줘. voice.mp3를 배경 음성으로 깔고, 문장마다 큰 흰 글자가 가운데 나오게`
- `video.mp4를 WhisperX로 한국어 받아쓰기해서 단어 단위 타이밍이 들어간 자막 파일로 만들어줘`
- `input.mp4를 9대16으로 잘라서 1080x1920 릴스용으로 만들어줘. 소리는 그대로`
- `블렌더에 흰 책상과 은색 노트북을 만들고, 카메라를 45도 위에 두고 1080x1920 이미지로 렌더링해줘`
- `대본.txt를 CosyVoice로 한국어 음성 파일로 만들어줘`

## 3일 연습표

- [ ] 1일차: FFmpeg 설치, 가로 영상 하나를 9:16으로 잘라 보기 (`scripts/to-916.sh`)
- [ ] 2일차: WhisperX로 그 영상의 자막 파일 만들기 (`scripts/subtitles.sh`)
- [ ] 3일차: Remotion에 영상과 자막을 넣어 20초 릴스 한 편 렌더링 (`scripts/make-reel.sh`)

## 주의

- **Remotion 라이선스:** 개인과 직원 3명 이하 회사는 무료예요. 그보다 큰 회사는 회사용 라이선스가 필요해요 (remotion.dev/license).
- **속도:** 그래픽카드가 없으면 WhisperX와 CosyVoice가 느려요. CPU 4코어 기준 5초짜리 목소리에 약 40초 걸렸어요.
- **목소리:** CosyVoice의 `--prompt-wav`에는 내 목소리나 동의받은 목소리만 넣으세요. 남의 목소리를 흉내 내는 건 본인 동의 없이 쓰면 안 돼요.
- **고유명사:** 받아쓰기가 틀릴 수 있어요. `public/reel/captions.json`을 한 번 훑어보고 고치세요.
- 영상을 내려받는 도구(yt-dlp 등)를 쓸 때는 저작권을 꼭 확인하세요.
