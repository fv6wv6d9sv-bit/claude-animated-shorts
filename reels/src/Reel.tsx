import type { Caption } from "@remotion/captions";
import { Audio, Video } from "@remotion/media";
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

// One reel = files in public/reel/ (made by scripts/make-reel.sh):
//   reel.json      { durationMs, video?, audio? }  video/audio are file names in public/reel/
//   captions.json  Caption[] with word timings (WhisperX -> scripts/whisperx_to_captions.py)
export type ReelProps = {
  folder: string;
  durationMs: number;
  video: string | null;
  audio: string | null;
  captions: Caption[];
  // How long one caption page may last before it breaks (ms).
  pageMs: number;
};

export const FPS = 30;

export const calculateReelMetadata: CalculateMetadataFunction<
  ReelProps
> = async ({ props }) => {
  const meta = await fetch(staticFile(`${props.folder}/reel.json`)).then(
    (r) => r.json(),
  );
  const captions: Caption[] = await fetch(
    staticFile(`${props.folder}/captions.json`),
  ).then((r) => r.json());
  return {
    durationInFrames: Math.max(1, Math.ceil((meta.durationMs / 1000) * FPS)),
    props: {
      ...props,
      durationMs: meta.durationMs,
      video: meta.video ?? null,
      audio: meta.audio ?? null,
      captions,
    },
  };
};

export type Page = {
  startMs: number;
  durationMs: number;
  tokens: { text: string; fromMs: number; toMs: number }[];
};

// Group words into on-screen pages. A page ends at a sentence end (. ? ! 。 …),
// at a pause of 400 ms+, or once it has lasted `pageMs`.
export const makePages = (captions: Caption[], pageMs: number): Page[] => {
  const pages: Page[] = [];
  let cur: Page | null = null;
  captions.forEach((c, i) => {
    const prev = captions[i - 1];
    const breakHere =
      !cur ||
      c.startMs - cur.startMs >= pageMs ||
      (prev && /[.?!。…]["')\]]?$/.test(prev.text.trim())) ||
      (prev && c.startMs - prev.endMs >= 400);
    if (breakHere) {
      cur = { startMs: c.startMs, durationMs: 0, tokens: [] };
      pages.push(cur);
    }
    const page = cur as Page;
    page.tokens.push({
      text: page.tokens.length === 0 ? c.text.trimStart() : c.text,
      fromMs: c.startMs,
      toMs: c.endMs,
    });
    page.durationMs = c.endMs - page.startMs;
  });
  return pages;
};

export const CaptionPage: React.FC<{
  tokens: { text: string; fromMs: number; toMs: number }[];
  startMs: number;
  // Vertical centre of the caption block, px from the top. Default: middle of the frame.
  top?: number;
}> = ({ tokens, startMs, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = startMs + (frame / fps) * 1000;
  const pop = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 6 });
  const scale = interpolate(pop, [0, 1], [0.85, 1]);

  return (
    <AbsoluteFill
      style={
        top === undefined
          ? { justifyContent: "center", alignItems: "center" }
          : { alignItems: "center", top: top - 200, height: 400, justifyContent: "center" }
      }
    >
      <div
        style={{
          width: 920,
          textAlign: "center",
          fontFamily: "'Pretendard', 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif",
          fontWeight: 900,
          fontSize: 92,
          lineHeight: 1.15,
          color: "white",
          WebkitTextStroke: "10px black",
          paintOrder: "stroke",
          textShadow: "0 8px 24px rgba(0,0,0,0.55)",
          transform: `scale(${scale})`,
          whiteSpace: "pre-wrap",
          // Korean: wrap between words, never inside one.
          wordBreak: "keep-all",
        }}
      >
        {tokens.map((t, i) => {
          // Lit from this word's start until the next word starts (one word at a time).
          const until = tokens[i + 1]?.fromMs ?? t.toMs;
          const active = nowMs >= t.fromMs && nowMs < until;
          return (
            <span key={i} style={{ color: active ? "#FFE14D" : "white" }}>
              {t.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = ({
  folder,
  video,
  audio,
  captions,
  pageMs,
}) => {
  const { fps } = useVideoConfig();
  const pages = useMemo(() => makePages(captions, pageMs), [captions, pageMs]);

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {video ? (
        <Video
          src={staticFile(`${folder}/${video}`)}
          objectFit="cover"
          style={{ width: "100%", height: "100%" }}
          // The voice track comes from `audio` when given; otherwise keep the clip's sound.
          muted={Boolean(audio)}
        />
      ) : null}
      {audio ? <Audio src={staticFile(`${folder}/${audio}`)} /> : null}
      {pages.map((page, i) => {
        const next = pages[i + 1];
        const from = Math.floor((page.startMs / 1000) * fps);
        const endMs = next ? next.startMs : page.startMs + page.durationMs;
        const dur = Math.max(1, Math.ceil(((endMs - page.startMs) / 1000) * fps));
        return (
          <Sequence key={i} from={from} durationInFrames={dur} layout="none">
            <CaptionPage tokens={page.tokens} startMs={page.startMs} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
