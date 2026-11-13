// Test scene for the code-drawn Mivo: alarm rings, a rubber arm slaps it quiet,
// Mivo sits up and yawns. Background = the user's empty bedroom illustration.
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, easeOut, prog } from "../../lib/parts";
import { F } from "../../lib/theme";
import { Mivo, MC, MivoPose } from "./Mivo";

export const RIGTEST_FRAMES = 215;
const BG = "series/a-day-with-mivo/video-01/bedroom.webp";

// bedroom.webp drawn at 1080×1935 (top −7.5): measured points in video px
export const CLOCK = { x: 780, y: 1300 };
const HIPS = { x: 400, y: 1575 };
const SCALE = 0.85;

const T = { ring: 4, annoyed: 18, reach: 30, slap: 50, back: 58, wake: 100, sit: 124, yawn: 152, yawnEnd: 192, smile: 198 };

export const RigTest: React.FC = () => {
  const f = useCurrentFrame();
  const fps = 30;
  const ringing = f >= T.ring && f < T.slap;

  // camera: slow push, small hit on the slap
  const cam = interpolate(f, [0, RIGTEST_FRAMES], [1.72, 1.84], { ...clamp, easing: easeInOut });
  const hit = f >= T.slap && f < T.slap + 8 ? Math.sin((f - T.slap) * 2.6) * 10 * (1 - (f - T.slap) / 8) : 0;

  // rubber arm: out from under the duvet to the clock and back
  const reachP = prog(f, T.reach, T.slap - T.reach, Easing.bezier(0.3, 0, 0.2, 1));
  const backP = prog(f, T.back, 14, easeInOut);
  const out = reachP * (1 - backP);
  const armR = {
    // rests under the duvet, then shoots out to the clock
    shoulder: interpolate(out, [0, 1], [100, 113]),
    elbow: 0,
    stretch: interpolate(out, [0, 1], [0.25, 2.1]),
  };

  // sit up with overshoot
  const sit = spring({ frame: f - T.sit, fps, config: { damping: 9, stiffness: 140 } });
  const rise = 150 * sit;

  const yawnP = prog(f, T.yawn, 14) * (1 - prog(f, T.yawnEnd - 6, 10));
  const stretchArms = yawnP;

  const blinkAt = [T.smile + 6];
  const blink = blinkAt.some((b) => f >= b && f < b + 5) ? 1 : 0;

  let pose: MivoPose;
  if (f < T.wake) {
    pose = {
      eyes: f >= T.annoyed && f < T.back + 10 ? "squeeze" : "closed",
      mouth: f >= T.annoyed && f < T.back + 10 ? "flat" : "sleep",
      brows: f >= T.annoyed && f < T.back + 10 ? -1 : 0,
      headTilt: 62,
      headDy: -34,
      armR,
      armL: { shoulder: 0, elbow: 0, stretch: 0.25 }, // tucked under the duvet
      breathe: Math.sin(f / 12),
    };
  } else {
    const awake = f >= T.wake;
    pose = {
      eyes: yawnP > 0.2 ? "closed" : awake ? "open" : "closed",
      blink,
      brows: f < T.sit ? 1 : yawnP > 0.2 ? -0.4 : 0.2,
      mouth: yawnP > 0.05 ? "yawn" : f >= T.smile ? "smile" : "o",
      mouthOpen: yawnP > 0.05 ? yawnP : 0.4,
      headTilt: interpolate(sit, [0, 1], [62, 0]) + (yawnP > 0 ? -4 * yawnP : 0),
      headDy: interpolate(sit, [0, 1], [-34, 0]),
      look: f < T.sit ? [8, -2] : [0, 0],
      armL: { shoulder: 10 + 135 * stretchArms, elbow: 10 - 35 * stretchArms },
      armR: { shoulder: 10 + 135 * stretchArms, elbow: 10 - 35 * stretchArms },
      breathe: Math.sin(f / 12),
    };
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF7E6", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${hit}px, ${hit * 0.4}px) scale(${cam})`, transformOrigin: "54.6% 68.8%" }}>
        <Img src={staticFile(BG)} style={{ position: "absolute", left: 0, top: -7.5, width: 1080, height: 1935 }} />
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <Mivo pose={pose} x={HIPS.x} y={HIPS.y - rise} scale={SCALE} />
          <Duvet />
          <Clock ringing={ringing} slap={f >= T.slap ? f - T.slap : -1} />
          {f < T.annoyed ? <Zzz f={f} /> : null}
          {f >= T.slap && f < T.slap + 14 ? <Pow f={f - T.slap} /> : null}
        </svg>
      </AbsoluteFill>
      <Sequence from={T.ring} durationInFrames={T.slap - T.ring} layout="none">
        <Audio src={staticFile("audio/sfx/alarm.wav")} volume={0.6} loop />
      </Sequence>
      {(
        [
          [T.reach, "slide_up", 0.4],
          [T.slap, "clack2", 0.8],
          [T.slap, "pop_low", 0.6],
          [T.wake, "pop", 0.45],
          [T.sit, "duvet", 0.6],
          [T.sit + 4, "land", 0.4],
          [T.yawn, "slide_down", 0.45],
          [T.smile + 6, "tick", 0.35],
        ] as [number, string, number][]
      ).map(([at, s, v], i) => (
        <Sequence key={i} from={at} durationInFrames={60} layout="none">
          <Audio src={staticFile(`audio/sfx/${s}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/** Front duvet that hides Mivo's body; matches the illustration's indigo duvet. */
export const Duvet: React.FC = () => (
  <g>
    <path
      d="M -40 1384 Q 140 1366 320 1384 Q 470 1398 588 1412 Q 572 1600 548 1980 L -40 1980 Z"
      fill="#7273CC"
      stroke={MC.ink}
      strokeWidth={7}
      strokeLinejoin="round"
    />
    <path d="M 20 1440 Q 220 1420 470 1452" fill="none" stroke="#5E5FB8" strokeWidth={10} strokeLinecap="round" />
    <path d="M 120 1560 q 60 60 30 160" fill="none" stroke={MC.ink} strokeWidth={6} strokeLinecap="round" opacity={0.6} />
  </g>
);

export const Clock: React.FC<{ ringing: boolean; slap: number }> = ({ ringing, slap }) => {
  const f = useCurrentFrame();
  const shake = ringing ? Math.sin(f * 3.3) * 7 : 0;
  const squash = slap >= 0 ? 1 - Math.exp(-slap / 4) * Math.cos(slap / 1.6) * 0.32 : 1;
  return (
    <g transform={`translate(${CLOCK.x + shake} ${CLOCK.y + 70}) scale(${1 / squash ** 0.5} ${squash}) translate(0 -70)`}>
      {/* bells */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`rotate(${s * 32 + (ringing ? Math.sin(f * 4 + s) * 10 : 0)})`}>
          <path d="M -26 -78 q 26 -34 52 0 z" fill="#F2C14E" stroke={MC.ink} strokeWidth={6} strokeLinejoin="round" />
        </g>
      ))}
      <rect x={-6} y={-92} width={12} height={20} rx={4} fill={MC.ink} />
      {/* legs */}
      <path d="M -36 50 l -14 22 M 36 50 l 14 22" stroke={MC.ink} strokeWidth={8} strokeLinecap="round" />
      <circle r={62} fill="#F2C14E" stroke={MC.ink} strokeWidth={7} />
      <circle r={46} fill="#FFF7E6" stroke={MC.ink} strokeWidth={5} />
      <line x1={0} y1={0} x2={0} y2={-30} stroke={MC.ink} strokeWidth={6} strokeLinecap="round" />
      <line x1={0} y1={0} x2={20} y2={8} stroke={MC.ink} strokeWidth={6} strokeLinecap="round" />
      <circle r={5} fill={MC.ink} />
      {ringing
        ? [-1, 1].map((s) => (
            <g key={s} opacity={Math.floor(f / 3) % 2 ? 1 : 0.5}>
              <path d={`M ${s * 82} -40 q ${s * 18} 30 0 60`} fill="none" stroke={MC.ink} strokeWidth={7} strokeLinecap="round" />
              <path d={`M ${s * 104} -56 q ${s * 26} 46 0 92`} fill="none" stroke={MC.ink} strokeWidth={7} strokeLinecap="round" />
            </g>
          ))
        : null}
    </g>
  );
};

export const Zzz: React.FC<{ f: number }> = ({ f }) => (
  <g>
    {[0, 1, 2].map((i) => {
      const t = ((f + i * 10) % 30) / 30;
      return (
        <text
          key={i}
          x={HIPS.x + 150 + t * 60 + i * 10}
          y={1180 - t * 140 - i * 20}
          fontFamily={F.poster}
          fontSize={46 + i * 14}
          fill={MC.ink}
          opacity={Math.sin(t * Math.PI)}
        >
          z
        </text>
      );
    })}
  </g>
);

export const Pow: React.FC<{ f: number }> = ({ f }) => {
  const p = easeOut(Math.min(1, f / 8));
  return (
    <g transform={`translate(${CLOCK.x} ${CLOCK.y - 70})`} opacity={1 - f / 14}>
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={Math.cos(a) * 60 * p} y1={Math.sin(a) * 60 * p} x2={Math.cos(a) * 110 * p} y2={Math.sin(a) * 110 * p} stroke={MC.ink} strokeWidth={8} strokeLinecap="round" />;
      })}
    </g>
  );
};
