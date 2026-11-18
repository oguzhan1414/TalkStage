// Shared pieces for the ads (src/ad/*): glyphs, marker scribble, card,
// end card and the sound player (music bed + SFX cues).
import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { Highlight, Mivo, PaperLines, prog } from "../lib/parts";
import { C, F, sticker } from "../lib/theme";

export const RED = "#E5383B";
export const FPS = 30;

export const Flame: React.FC<{ size: number; out?: number }> = ({ size, out = 0 }) => {
  const f = useCurrentFrame();
  const flick = 1 + Math.sin(f / 2.3) * 0.04 * (1 - out);
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" style={{ overflow: "visible" }}>
      <g transform={`translate(50 115) scale(${flick * (1 - out * 0.85)} ${flick * (1 - out * 0.9)}) translate(-50 -115)`}>
        <path d="M50 4 C 62 30 92 44 88 78 C 85 102 68 116 50 116 C 30 116 12 102 12 80 C 12 58 28 50 32 30 C 42 44 44 52 46 58 C 52 40 52 22 50 4 Z" fill={C.flame} stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />
        <path d="M50 60 C 58 72 68 80 64 96 C 62 106 56 110 50 110 C 42 110 36 104 36 94 C 36 84 44 78 46 68 Z" fill={C.sun} />
      </g>
      {out > 0
        ? [0, 1, 2].map((i) => (
            <circle key={i} cx={46 + i * 6} cy={60 - out * 90 - i * 18} r={10 + i * 4} fill="rgba(255,255,255,0.35)" opacity={1 - out} />
          ))
        : null}
    </svg>
  );
};

/** Red marker scribble that draws across a w×h box. */
export const Scribble: React.FC<{ w: number; h: number; p: number; seed?: number }> = ({ w, h, p, seed = 0 }) => {
  const pts: string[] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w * 0.9 + w * 0.05;
    const y = i % 2 === 0 ? h * (0.18 + ((seed + i) % 3) * 0.04) : h * (0.78 - ((seed + i) % 2) * 0.05);
    pts.push(`${i === 0 ? "M" : "L"} ${x} ${y}`);
  }
  const d = pts.join(" ") + ` M ${w * 0.05} ${h * 0.92} L ${w * 0.95} ${h * 0.08}`;
  const len = 6000;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      <path d={d} fill="none" stroke={RED} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} opacity={0.92} />
    </svg>
  );
};

export const Card: React.FC<{ children: React.ReactNode; w?: number; h?: number; bg?: string }> = ({ children, w = 780, h = 560, bg = C.white }) => (
  <div
    style={{
      position: "relative",
      width: w,
      height: h,
      background: bg,
      borderRadius: 44,
      ...sticker(1, C.ink, 7),
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      overflow: "visible",
    }}
  >
    {children}
  </div>
);

export const Finger: React.FC<{ x: number; y: number; press: number }> = ({ x, y, press }) => (
  <svg width={110} height={140} viewBox="0 0 110 140" style={{ position: "absolute", left: x, top: y, transform: `scale(${1 - press * 0.12})`, transformOrigin: "30% 10%" }}>
    <path d="M30 10 C 30 0 46 0 46 10 L 46 60 L 80 66 C 96 70 100 80 98 96 L 92 130 L 36 130 L 14 88 C 8 76 20 68 30 78 Z" fill="#F2C6A0" stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />
    {press > 0.5 ? <circle cx={38} cy={4} r={26 * press} fill="none" stroke={C.ink} strokeWidth={5} opacity={1 - press * 0.6} /> : null}
  </svg>
);

/** End card: wordmark, two lines (the second has a highlighted word), Mivo, store pill. Frames are local to its Sequence. */
export const EndCard: React.FC<{ line1: string; mark: string; rest: string; pose?: string }> = ({ line1, mark, rest, pose = "wave" }) => {
  const t = useCurrentFrame();
  const markIn = spring({ frame: t - 2, fps: FPS, config: { damping: 10, stiffness: 200 } });
  const pill = spring({ frame: t - 24, fps: FPS, config: { damping: 9, stiffness: 220 } });
  const bounce = Math.abs(Math.sin(t / 7)) * 10 * pill;
  const longest = Math.max(line1.length, mark.length + rest.length + 1);
  const size = longest > 20 ? 84 : longest > 16 ? 96 : 112;
  return (
    <AbsoluteFill>
      <PaperLines />
      <div style={{ position: "absolute", top: 210, width: 1080, display: "flex", justifyContent: "center", transform: `scale(${markIn})` }}>
        <Img src={staticFile("brand/wordmark.png")} style={{ width: 560 }} />
      </div>
      <div style={{ position: "absolute", top: 420, width: 1080, textAlign: "center" }}>
        {[0, 1].map((i) => {
          const sp = spring({ frame: t - 8 - i * 7, fps: FPS, config: { damping: 10, stiffness: 240 } });
          return (
            <div key={i} style={{ fontFamily: F.poster, fontSize: size, lineHeight: 1.08, whiteSpace: "nowrap", color: C.ink, transform: `scale(${sp})`, opacity: Math.min(1, sp * 2) }}>
              {i === 0 ? line1 : (
                <>
                  <Highlight p={prog(t, 18, 8)}>{mark}</Highlight> {rest}
                </>
              )}
            </div>
          );
        })}
      </div>
      <Mivo poses={[{ at: 0, pose }]} x={540} y={1590} h={760} enterAt={4} />
      <div style={{ position: "absolute", top: 1600 - bounce, width: 1080, display: "flex", justifyContent: "center" }}>
        <div style={{ background: C.sun, borderRadius: 999, padding: "20px 56px 26px", fontFamily: F.poster, fontSize: 76, color: C.ink, transform: `scale(${pill})`, ...sticker(1, C.ink, 7) }}>
          Google Play'de ücretsiz
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type Cue = [number, string, number];

export const AdSound: React.FC<{ music: string; cues: Cue[]; musicVolume?: number }> = ({ music, cues, musicVolume = 0.55 }) => (
  <>
    <Audio src={staticFile(`audio/${music}`)} volume={musicVolume} />
    {cues.map(([at, s, v], i) => (
      <Sequence key={i} from={at} durationInFrames={75} layout="none">
        <Audio src={staticFile(`audio/sfx/${s}.wav`)} volume={v} />
      </Sequence>
    ))}
  </>
);

/** Countdown ring with a big number; `p` 0→1 drains the ring. */
export const CountdownRing: React.FC<{ n: number; p: number; size?: number; color?: string }> = ({ n, p, size = 260, color = C.flame }) => {
  const r = size / 2 - 14;
  const len = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill={C.white} stroke={C.ink} strokeWidth={8} />
        <circle cx={size / 2} cy={size / 2} r={r - 14} fill="none" stroke={color} strokeWidth={22} strokeDasharray={len} strokeDashoffset={len * p} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F.poster, fontSize: size * 0.5, color: C.ink }}>{n}</div>
    </div>
  );
};

/** Dark pill label. */
export const Chip: React.FC<{ children: React.ReactNode; scale?: number; bg?: string; color?: string; size?: number }> = ({ children, scale = 1, bg = C.ink, color = C.white, size = 46 }) => (
  <div style={{ background: bg, color, borderRadius: 999, padding: "14px 40px 18px", fontFamily: F.body, fontWeight: 800, fontSize: size, transform: `scale(${scale})`, display: "inline-block" }}>{children}</div>
);
