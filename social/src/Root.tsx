import React from "react";
import { Composition } from "remotion";
import { Promo, PROMO_FRAMES } from "./promo/Promo";
import { Video01, V01_FRAMES } from "./series/Video01";

export const Root: React.FC = () => (
  <>
    {/* Meta / Reels / TikTok / Shorts */}
    <Composition
      id="PromoVertical"
      component={Promo}
      durationInFrames={PROMO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ lang: "tr" }}
    />
    {/* Google Play promo video (YouTube link), landscape */}
    <Composition
      id="PromoWide"
      component={Promo}
      durationInFrames={PROMO_FRAMES}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ lang: "en" }}
    />
    {/* A Day with Mivo (Reels series) */}
    <Composition id="MivoDay-V01" component={Video01} durationInFrames={V01_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
