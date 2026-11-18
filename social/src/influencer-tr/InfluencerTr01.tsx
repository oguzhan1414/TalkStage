// Silent AI-character short #01 (TR, 9:16, 15 s): the character's silent
// reaction with a POV hook, then a real Spekvia screen recording (Mivo asks,
// hint card + live transcript, Mivo's "Güzel!"), then the end card.
// The character is openly labelled "AI karakter". Media in public/influencer-tr/
// (gitignored: recordings are personal). Cuts on the 120 BPM grid of
// audio-src/make_music_ad.py "influencer-tr-01".
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, easeOut, Highlight, prog } from "../lib/parts";
import { C, F, sticker } from "../lib/theme";
import { AdSound, Cue, FPS } from "../ad/common";

export const T = { hook: 0, a: 105, b: 198, c: 273, end: 390 };
export const INFLUENCER_TR01_FRAMES = 450;

// Screen recording: 576×1296. Drawn full width (×1.875), bottom-aligned, so the
// status bar and app header are off screen.
const REC = { w: 576, h: 1296, s: 1080 / 576 };
const REC_TOP = 1920 - REC.h * REC.s; // −510
const recY = (y: number) => REC_TOP + y * REC.s;

/** One clip of the recording: `from` seconds, optional speed, slow push-in on a focus point. */
const Rec: React.FC<{ from: number; dur: number; rate?: number; focus: [number, number]; muted?: boolean }> = ({ from, dur, rate = 1, focus, muted }) => {
  const t = useCurrentFrame();
  const zoom = interpolate(t, [0, dur], [1.0, 1.12], { ...clamp, easing: easeInOut });
  const fx = focus[0] * REC.s;
  const fy = recY(focus[1]);
  return (
    <AbsoluteFill style={{ background: "#F6F7FB", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom})`, transformOrigin: `${fx}px ${fy}px` }}>
        <OffthreadVideo
          src={staticFile("influencer-tr/demo-01.mp4")}
          startFrom={Math.round(from * FPS)}
          playbackRate={rate}
          muted={muted}
          style={{ position: "absolute", left: 0, top: REC_TOP, width: 1080, height: REC.h * REC.s }}
        />
      </div>
    </AbsoluteFill>
  );
};

/** Pulsing outline around a region of the recording (source px). */
const Spot: React.FC<{ x: number; y: number; w: number; h: number; at?: number; zoomTo?: [number, number]; dur: number }> = ({ x, y, w, h, at = 6, zoomTo, dur }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 10, stiffness: 200 } });
  const pulse = 1 + Math.sin((t - at) / 5) * 0.012;
  const zoom = interpolate(t, [0, dur], [1.0, 1.12], { ...clamp, easing: easeInOut });
  const fx = (zoomTo ?? [0, 0])[0] * REC.s;
  const fy = recY((zoomTo ?? [0, 0])[1]);
  const L = x * REC.s;
  const Tp = recY(y);
  const sx = fx + (L - fx) * zoom;
  const sy = fy + (Tp - fy) * zoom;
  return (
    <div
      style={{
        position: "absolute",
        left: sx - 14,
        top: sy - 14,
        width: w * REC.s * zoom + 28,
        height: h * REC.s * zoom + 28,
        borderRadius: 36,
        border: `9px solid ${C.flame}`,
        boxShadow: `0 0 0 6px rgba(255,122,89,0.25)`,
        transform: `scale(${(0.85 + 0.15 * sp) * pulse})`,
        opacity: Math.min(1, sp * 1.5),
      }}
    />
  );
};

/** Feature label at the top of the demo. */
const Label: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.ink }) => {
  const t = useCurrentFrame();
  const sp = spring({ frame: t - 2, fps: FPS, config: { damping: 10, stiffness: 240 } });
  return (
    <div style={{ position: "absolute", top: 210, width: 1080, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          background: color,
          color: C.white,
          borderRadius: 999,
          padding: "18px 46px 24px",
          fontFamily: F.poster,
          fontSize: 66,
          transform: `scale(${sp}) rotate(-1.5deg)`,
          boxShadow: "0 12px 30px rgba(27,22,71,0.25)",
          whiteSpace: "nowrap",
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** Quick white flash + zoom punch used on every cut. */
const Punch: React.FC = () => {
  const t = useCurrentFrame();
  const o = 1 - prog(t, 0, 5);
  return o > 0 ? <AbsoluteFill style={{ background: C.white, opacity: o * 0.8 }} /> : null;
};

const Hook: React.FC = () => {
  const t = useCurrentFrame();
  const out = prog(t, T.a - 8, 8, Easing.in(Easing.cubic));
  const line = (i: number) => spring({ frame: t - 4 - i * 6, fps: FPS, config: { damping: 11, stiffness: 240 } });
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <AbsoluteFill style={{ transform: `scale(${1 + out * 0.25})`, opacity: 1 - out * 0.6, filter: out > 0.05 ? `blur(${out * 12}px)` : undefined }}>
        <OffthreadVideo src={staticFile("influencer-tr/tr-desk-word.mp4")} muted style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      </AbsoluteFill>
      {/* top text band: covers the phone-UI graphics baked into the still */}
      <div style={{ position: "absolute", top: 0, left: 0, width: 1080, background: "rgba(255,255,255,0.97)", padding: "150px 60px 40px", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
        <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 44, color: "rgba(27,22,71,0.55)", marginBottom: 8, opacity: line(0) }}>POV:</div>
        {["Kafanda cümle hazır", "ama ağzından çıkmıyor"].map((l, i) => (
          <div key={l} style={{ fontFamily: F.poster, fontSize: 84, lineHeight: 1.08, color: C.ink, transform: `translateY(${(1 - line(i + 1)) * 40}px)`, opacity: Math.min(1, line(i + 1) * 1.5) }}>
            {i === 1 ? (
              <>
                ama <Highlight p={prog(t, 22, 8)} color={C.sun}>ağzından çıkmıyor</Highlight>
              </>
            ) : (
              l
            )}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 40, bottom: 230, background: "rgba(0,0,0,0.55)", color: C.white, borderRadius: 14, padding: "8px 18px", fontFamily: F.body, fontWeight: 800, fontSize: 30 }}>
        AI karakter
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const t = useCurrentFrame();
  const sp = (d: number) => spring({ frame: t - d, fps: FPS, config: { damping: 10, stiffness: 220 } });
  return (
    <AbsoluteFill style={{ background: C.cream, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 40 }}>
      <Img src={staticFile("brand/wordmark.png")} style={{ width: 560, transform: `scale(${sp(0)})` }} />
      <div style={{ fontFamily: F.poster, fontSize: 92, color: C.ink, textAlign: "center", lineHeight: 1.08, transform: `scale(${sp(6)})` }}>
        Mivo ile
        <br />
        <Highlight p={prog(t, 14, 8)}>sesli pratik</Highlight>
      </div>
      <Img src={staticFile("mivo/success.webp")} style={{ height: 520, opacity: Math.min(1, sp(8) * 2), transform: `translateY(${Math.max(0, 1 - sp(8)) * 600}px)` }} />
      <div style={{ background: C.sun, borderRadius: 999, padding: "20px 56px 26px", fontFamily: F.poster, fontSize: 70, color: C.ink, transform: `scale(${sp(12)})`, ...sticker(1, C.ink, 7) }}>
        Google Play'de ücretsiz
      </div>
    </AbsoluteFill>
  );
};

const CUES: Cue[] = [
  [4, "pop_low", 0.4],
  [10, "pop", 0.35],
  [16, "pop", 0.35],
  [22, "zip", 0.3],
  [T.a - 8, "whoosh_big", 0.5],
  [T.a, "pop_high", 0.35],
  [T.a + 6, "ding_low", 0.25],
  [T.b - 3, "whoosh_short", 0.4],
  [T.b, "shutter", 0.4],
  [T.b + 2, "pop_high", 0.3],
  [T.c - 3, "whoosh_short", 0.4],
  [T.c, "shutter", 0.4],
  [T.c + 4, "ding", 0.35],
  [T.end - 3, "whoosh", 0.4],
  [T.end, "tada", 0.5],
  [T.end + 12, "pop", 0.4],
];

export const InfluencerTr01: React.FC = () => (
  <AbsoluteFill style={{ background: C.cream }}>
    <Sequence from={T.hook} durationInFrames={T.a}>
      <Hook />
    </Sequence>
    {/* A: Mivo asks (Mivo's own voice from the recording) */}
    <Sequence from={T.a} durationInFrames={T.b - T.a}>
      <Rec from={44.7} dur={T.b - T.a} focus={[288, 960]} />
      <Spot x={30} y={898} w={470} h={78} dur={T.b - T.a} zoomTo={[288, 960]} />
      <Label>Mivo seninle konuşur</Label>
      <Punch />
    </Sequence>
    {/* B: hint card + live transcript, sped up, silent */}
    <Sequence from={T.b} durationInFrames={T.c - T.b}>
      <Rec from={55.2} rate={1.76} dur={T.c - T.b} focus={[288, 1100]} muted />
      <Label color={C.violet}>Takılırsan ipucu verir</Label>
      <Punch />
    </Sequence>
    {/* C: "Güzel! Yes, I am a new student." */}
    <Sequence from={T.c} durationInFrames={T.end - T.c}>
      {/* the app speaks "Güzel!" ~2 s before the text lands: picture from 63.9 s, sound from 62.2 s */}
      <Rec from={63.9} dur={T.end - T.c} focus={[288, 1000]} muted />
      <Audio src={staticFile("influencer-tr/demo-01.mp4")} startFrom={Math.round(62.2 * FPS)} />
      <Spot x={14} y={880} w={520} h={190} at={16} dur={T.end - T.c} zoomTo={[288, 1000]} />
      <Label color="#18A35E">Doğru söyleyince devam eder</Label>
      <Punch />
    </Sequence>
    <Sequence from={T.end} durationInFrames={INFLUENCER_TR01_FRAMES - T.end}>
      <End />
      <Punch />
    </Sequence>
    <AdSound music="music-ad-influencer-tr-01.wav" cues={CUES} musicVolume={0.3} />
  </AbsoluteFill>
);
