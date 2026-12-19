import React from "react";
import { Composition } from "remotion";
import { SpotLensDemo, DURATION, FPS } from "./Video";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Landscape" component={SpotLensDemo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="Vertical" component={SpotLensDemo} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
  </>
);
