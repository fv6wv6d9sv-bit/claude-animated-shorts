import { Composition } from "remotion";
import { FPS, Reel, calculateReelMetadata } from "./Reel";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* 1080x1920 vertical reel. Files come from public/reel/ (see README-KO.md). */}
      <Composition
        id="Reel"
        component={Reel}
        width={1080}
        height={1920}
        fps={FPS}
        durationInFrames={FPS * 20}
        defaultProps={{
          folder: "reel",
          durationMs: 20000,
          video: null,
          audio: null,
          captions: [],
          pageMs: 1200,
        }}
        calculateMetadata={calculateReelMetadata}
      />
    </>
  );
};
