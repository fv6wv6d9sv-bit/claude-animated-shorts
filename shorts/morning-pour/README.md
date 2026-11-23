# Morning Pour — 35 s vertical short (1440x2560, 30 fps)

A barista picks beans, weighs them, grinds them, blooms and pours a filter coffee, then serves the cup.
Built with the cartoon-3d-short look (`templates/bridge`: toon.ts, shade.ts, cardshade.ts, ink.ts, lensblur.ts, grade.ts
are reused; toon.ts gains an apron, arm colour and arm-pose overrides with held props).
No voice, no captions: an original jazz-hop cue + synthesized foley, every hit timed to `EV` in `src/story.ts`.

| File | Role |
|---|---|
| `src/story.ts` | set positions, beat frames (`EV`), shots + camera glides, grinder kicks |
| `src/cafe.ts` | the cafe set, props, beans, streams, steam, barista + hand cards, per-frame posing |
| `src/paint.ts` | painted canvas textures (wood, plaster, wainscot, tiles, window view, chalkboard doodles, scale readout) |
| `src/Brew.tsx` | composer: ink -> lens blur -> bloom -> neutral tone map -> grade, MSAA 4 |
| `audio/sound.py` | music + SFX + master (-14 LUFS, -1.1 dBTP) -> `mix.wav` |

```
npm i        # remotion 4.0.545, three 0.180, @react-three/fiber 9, postprocessing 6
./stills.sh out/st 60,330,700,1040          # look checks
npx remotion render src/index.ts BrewShort out/video.mp4 --codec h264 --crf 16 --concurrency 2 --timeout 400000
python3 audio/sound.py
ffmpeg -i out/video.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k out/morning_pour.mp4
```
