import type { Caption } from "@remotion/captions";
import { Audio } from "@remotion/media";
import { useMemo } from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CaptionPage, FPS, makePages } from "./Reel";

// "Did you know" style Short: one scene per narration line, each with a gradient,
// a title chip, big emoji that pop in on cue, and word-highlight captions.
//
// Files in public/<folder>/:
//   voice.wav      narration (scripts/cosyvoice_tts.py --lines)
//   captions.json  word timings (scripts/subtitles.sh)
//   scenes.json    Scene[] (times in seconds, same clock as voice.wav)
export type SceneItem = { emoji: string; at: number; cross?: boolean };
export type Scene = {
  start: number;
  end: number;
  title: string;
  colors: [string, string];
  items: SceneItem[];
};

export type FactShortProps = {
  folder: string;
  durationMs: number;
  captions: Caption[];
  scenes: Scene[];
};

export const calculateFactShortMetadata: CalculateMetadataFunction<
  FactShortProps
> = async ({ props }) => {
  const get = (f: string) =>
    fetch(staticFile(`${props.folder}/${f}`)).then((r) => r.json());
  const [scenes, captions]: [Scene[], Caption[]] = await Promise.all([
    get("scenes.json"),
    get("captions.json"),
  ]);
  // Hold the last scene 0.6 s after the voice ends.
  const durationMs = Math.round((scenes[scenes.length - 1].end + 0.6) * 1000);
  return {
    durationInFrames: Math.ceil((durationMs / 1000) * FPS),
    props: { ...props, durationMs, scenes, captions },
  };
};

const Background: React.FC<{ colors: [string, string] }> = ({ colors }) => {
  const frame = useCurrentFrame();
  const angle = 160 + frame * 0.6;
  return (
    <AbsoluteFill
      style={{ background: `linear-gradient(${angle}deg, ${colors[0]}, ${colors[1]})` }}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const x = 540 + Math.sin(frame / 40 + i * 1.7) * 420;
        const y = 300 + i * 340 + Math.cos(frame / 55 + i) * 60;
        const r = 140 + i * 30;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - r,
              top: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.12)",
              filter: "blur(4px)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Title: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: { damping: 14, mass: 0.6 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 250,
        width: "100%",
        display: "flex",
        justifyContent: "center",
        transform: `translateY(${interpolate(p, [0, 1], [-160, 0])}px) rotate(${interpolate(p, [0, 1], [-8, -2])}deg)`,
      }}
    >
      <div
        style={{
          background: "white",
          color: "#111",
          padding: "22px 44px",
          borderRadius: 28,
          fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif",
          fontWeight: 900,
          fontSize: 72,
          boxShadow: "0 14px 0 rgba(0,0,0,0.25)",
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Emoji: React.FC<{ item: SceneItem; index: number; count: number; sceneStart: number }> = ({
  item,
  index,
  count,
  sceneStart,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - Math.round((item.at - sceneStart) * fps);
  if (local < 0) return null;
  const pop = spring({ frame: local, fps, config: { damping: 9, mass: 0.7 } });
  const size = count > 1 ? 300 : 420;
  const gapX = count > 1 ? (index - (count - 1) / 2) * 400 : 0;
  const bob = Math.sin((frame + index * 20) / 12) * 14;
  const cross = item.cross
    ? spring({ frame: local - 10, fps, config: { damping: 200 }, durationInFrames: 8 })
    : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: 540 + gapX - size / 2,
        top: 760 - size / 2 + bob,
        width: size,
        height: size,
        fontSize: size * 0.85,
        lineHeight: `${size}px`,
        textAlign: "center",
        transform: `scale(${pop}) rotate(${interpolate(pop, [0, 1], [-25, 0])}deg)`,
        filter: "drop-shadow(0 24px 20px rgba(0,0,0,0.35))",
      }}
    >
      {item.emoji}
      {item.cross
        ? [45, -45].map((deg) => (
            <div
              key={deg}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: size * 1.05,
                height: size * 0.13,
                marginLeft: (-size * 1.05) / 2,
                marginTop: (-size * 0.13) / 2,
                background: "#ff1f1f",
                border: "8px solid white",
                borderRadius: 999,
                boxShadow: "0 8px 18px rgba(0,0,0,0.35)",
                transform: `rotate(${deg}deg) scaleX(${cross})`,
              }}
            />
          ))
        : null}
    </div>
  );
};

const SceneView: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  // Short white flash + punch-in at every scene start.
  const flash = interpolate(frame, [0, 5], [0.7, 0], { extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [0, 8], [1.08, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      <Background colors={scene.colors} />
      <Title text={scene.title} />
      {scene.items.map((it, i) => (
        <Emoji key={i} item={it} index={i} count={scene.items.length} sceneStart={scene.start} />
      ))}
      <AbsoluteFill style={{ background: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

const Progress: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        height: 14,
        width: `${(frame / durationInFrames) * 100}%`,
        background: "#FFE14D",
      }}
    />
  );
};

export const FactShort: React.FC<FactShortProps> = ({ folder, captions, scenes }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const pages = useMemo(() => makePages(captions, 1100), [captions]);
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {scenes.map((s, i) => {
        const from = Math.round(s.start * fps);
        const to = i + 1 < scenes.length ? Math.round(scenes[i + 1].start * fps) : durationInFrames;
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} name={s.title}>
            <SceneView scene={s} />
          </Sequence>
        );
      })}
      <Audio src={staticFile(`${folder}/voice.wav`)} />
      {pages.map((page, i) => {
        const next = pages[i + 1];
        const from = Math.floor((page.startMs / 1000) * fps);
        const endMs = next ? next.startMs : page.startMs + page.durationMs + 400;
        const dur = Math.max(1, Math.ceil(((endMs - page.startMs) / 1000) * fps));
        return (
          <Sequence key={`c${i}`} from={from} durationInFrames={dur} layout="none">
            <CaptionPage tokens={page.tokens} startMs={page.startMs} top={1260} />
          </Sequence>
        );
      })}
      <Progress />
    </AbsoluteFill>
  );
};
