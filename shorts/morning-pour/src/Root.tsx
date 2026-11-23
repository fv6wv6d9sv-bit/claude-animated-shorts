import React from "react";
import { Composition } from "remotion";
import { BrewShort, BREW_FRAMES } from "./Brew";
export const Root: React.FC = () => (
  <Composition id="BrewShort" component={BrewShort} durationInFrames={BREW_FRAMES} fps={30} width={1440} height={2560} />
);
