// Zeynep v01 — organic, diary-style short (9:16, ~9.5 s). Native look on
// purpose: one hard cut, TikTok-style white text with a black outline, raw
// screen recording, no labels, flashes, end card or music (trending sound is
// added in the app at upload). The account discloses the AI character via the
// platform's AI-generated toggle and its bio, not inside the video.
import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { FPS } from "../ad/common";
import { F } from "../lib/theme";

export const ZV = { hook: 0, cut: 105 };
// after the cut the recording runs from the hint card (53.4 s) to the finished
// transcript (59.6 s): no dead time, the waveform starts ~1.8 s after the cut
const REC_FROM = 53.4;
const REC_TO = 59.6;
export const ZEYNEP_V01_FRAMES = ZV.cut + Math.round((REC_TO - REC_FROM) * 30);

const REC_W = 576;
const REC_H = 1296;
const ZOOM = 1.06; // pushes the screen-recorder's grey timer bubble off the right edge
const S = (1080 / REC_W) * ZOOM;
const REC_LEFT = (1080 - REC_W * S) / 2;
const REC_TOP = 1920 - REC_H * S; // bottom-aligned
const BAND = 300; // white strip at the top for the caption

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
    src={staticFile("influencer-tr/demo-01.mp4")}
    startFrom={Math.round(from * FPS)}
    playbackRate={rate}
    muted={muted}
    style={{ position: "absolute", left: REC_LEFT, top: REC_TOP, width: REC_W * S, height: REC_H * S }}
  />
);

export const ZeynepV01: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={ZV.hook} durationInFrames={ZV.cut}>
        <OffthreadVideo src={staticFile("influencer-tr/zeynep-library.mp4")} muted style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      </Sequence>
      {/* hint card pops, mic starts, her answer becomes text; Mivo's question is heard over the first second */}
      <Sequence from={ZV.cut} durationInFrames={ZEYNEP_V01_FRAMES - ZV.cut}>
        <AbsoluteFill style={{ background: "#fff" }}>
          <Rec from={REC_FROM} muted />
          <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: BAND, background: "#fff" }} />
          {/* the recorder's floating timer bubble sits here; paint it over with the app's own background */}
          <div style={{ position: "absolute", left: 1028, top: 590, width: 52, height: 140, background: "#F8F9FC" }} />
        </AbsoluteFill>
        <Audio src={staticFile("influencer-tr/demo-01.mp4")} startFrom={Math.round(44.7 * FPS)} endAt={Math.round(46.0 * FPS)} />
      </Sequence>
      {f < ZV.cut ? (
        <NativeText lines={["altyazısız dizi izliyorum ama", "“Are you a student?”", "sorusuna cevap veremiyorum"]} top={300} size={60} boxed />
      ) : (
        <NativeText lines={["neyse bunu deniyorum"]} top={170} size={56} boxed />
      )}
      <Audio src={staticFile("influencer-tr/zeynep-library.mp4")} volume={0.5} />
    </AbsoluteFill>
  );
};
