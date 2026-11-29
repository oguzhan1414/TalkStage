import React from "react";
import { Composition } from "remotion";
import { Promo, PROMO_FRAMES } from "./promo/Promo";
import { Video01, V01_FRAMES } from "./series/Video01";
import { RigSheet } from "./series/rig/RigSheet";
import { AdMethod, AD_FRAMES } from "./ad/AdMethod";
import { AdMistake, MISTAKE_FRAMES } from "./ad/AdMistake";
import { AdTurn, TURN_FRAMES } from "./ad/AdTurn";
import { InfluencerTr01, INFLUENCER_TR01_FRAMES } from "./influencer-tr/InfluencerTr01";
import { ZeynepV01, ZEYNEP_V01_FRAMES } from "./influencer-tr/ZeynepV01";
import { ZeynepGun01, ZEYNEP_GUN_FRAMES, episodeFrames } from "./influencer-tr/ZeynepGun";
import { DAY2, DAY3, DAY4, DAY5, ZeynepGun02, ZeynepGun03, ZeynepGun04, ZeynepGun05 } from "./influencer-tr/episodes";
import { RigTest, RIGTEST_FRAMES } from "./series/rig/RigTest";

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
    {/* Ads */}
    <Composition id="Ad-Method" component={AdMethod} durationInFrames={AD_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ad-Mistake" component={AdMistake} durationInFrames={MISTAKE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ad-Turn" component={AdTurn} durationInFrames={TURN_FRAMES} fps={30} width={1080} height={1920} />
    {/* AI-character shorts */}
    <Composition id="Influencer-TR-01" component={InfluencerTr01} durationInFrames={INFLUENCER_TR01_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-V01" component={ZeynepV01} durationInFrames={ZEYNEP_V01_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-Gun-05" component={ZeynepGun05} durationInFrames={episodeFrames(DAY5)} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-Gun-04" component={ZeynepGun04} durationInFrames={episodeFrames(DAY4)} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-Gun-03" component={ZeynepGun03} durationInFrames={episodeFrames(DAY3)} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-Gun-02" component={ZeynepGun02} durationInFrames={episodeFrames(DAY2)} fps={30} width={1080} height={1920} />
    <Composition id="Zeynep-Gun-01" component={ZeynepGun01} durationInFrames={ZEYNEP_GUN_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="RigSheet" component={RigSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="RigTest" component={RigTest} durationInFrames={RIGTEST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MivoDay-V01" component={Video01} durationInFrames={V01_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
