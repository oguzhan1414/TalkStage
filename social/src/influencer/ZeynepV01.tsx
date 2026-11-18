// Zeynep v01 — organic, diary-style short (9:16, ~9.5 s). Native look on
// purpose: one hard cut, TikTok-style white text with a black outline, raw
// screen recording, no labels, flashes, end card or music (trending sound is
// added in the app at upload). The account discloses the AI character via the
// platform's AI-generated toggle and its bio, not inside the video.
import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FPS } from "../ad/common";
import { F } from "../lib/theme";

export const ZV = { hook: 0, cut: 105, hint: 198 };
export const ZEYNEP_V01_FRAMES = 285;

const REC_W = 576;
const REC_H = 1296;
const S = 1080 / REC_W;
const TOP = 1920 - REC_H * S; // bottom-aligned: status bar and app header off screen

/** TikTok-style caption: white, heavy, black outline (on video), or black on a
 * white box (on the light app screen, like TikTok's background text style). */
const NativeText: React.FC<{ lines: string[]; top: number; size?: number; boxed?: boolean }> = ({ lines, top, size = 70, boxed }) =>
  boxed ? (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {lines.map((l) => (
        <div key={l} style={{ background: "#fff", color: "#000", fontFamily: F.body, fontWeight: 800, fontSize: size, lineHeight: 1.2, padding: "6px 22px 10px", borderRadius: 14, boxShadow: "0 4px 18px rgba(0,0,0,0.18)" }}>
          {l}
        </div>
      ))}
    </div>
  ) : (
  <div style={{ position: "absolute", top, left: 70, right: 70, textAlign: "center" }}>
    {lines.map((l) => (
      <div
        key={l}
        style={{
          fontFamily: F.body,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1.18,
          color: "#fff",
          WebkitTextStroke: "3px #000",
          paintOrder: "stroke fill",
          textShadow: "0 2px 6px rgba(0,0,0,0.35)",
        }}
      >
        {l}
      </div>
    ))}
  </div>
  );

const Rec: React.FC<{ from: number; rate?: number; muted?: boolean }> = ({ from, rate = 1, muted }) => (
  <OffthreadVideo
    src={staticFile("influencer/demo-01.mp4")}
    startFrom={Math.round(from * FPS)}
    playbackRate={rate}
    muted={muted}
    style={{ position: "absolute", left: 0, top: TOP, width: 1080, height: REC_H * S }}
  />
);

export const ZeynepV01: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={ZV.hook} durationInFrames={ZV.cut}>
        <OffthreadVideo src={staticFile("influencer/zeynep-library.mp4")} muted style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      </Sequence>
      {/* Mivo asks the exact question from the hook (with its own voice) */}
      <Sequence from={ZV.cut} durationInFrames={ZV.hint - ZV.cut}>
        <AbsoluteFill style={{ background: "#F6F7FB" }}>
          <Rec from={44.7} />
        </AbsoluteFill>
      </Sequence>
      {/* hint card + her answer turning into text, a little faster */}
      <Sequence from={ZV.hint} durationInFrames={ZEYNEP_V01_FRAMES - ZV.hint}>
        <AbsoluteFill style={{ background: "#F6F7FB" }}>
          <Rec from={54.2} rate={1.85} muted />
        </AbsoluteFill>
      </Sequence>
      {f < ZV.cut ? (
        <NativeText lines={["altyazısız dizi izliyorum ama", "“Are you a student?”", "sorusuna cevap veremiyorum"]} top={330} />
      ) : (
        <NativeText lines={["neyse bunu deniyorum"]} top={280} size={56} boxed />
      )}
      <Audio src={staticFile("influencer/zeynep-library.mp4")} volume={0.5} />
    </AbsoluteFill>
  );
};
