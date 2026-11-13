import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { C, sticker, useLayout } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

/** 0→1 over [from, from+dur] with an expo-ish ease. */
export const prog = (frame: number, from: number, dur: number, ease = easeOut) =>
  interpolate(frame, [from, from + dur], [0, 1], { ...clamp, easing: ease });

/** Damped wobble that starts at `at` (squash & stretch after a landing). */
export const wobble = (frame: number, at: number, amp = 0.14, decay = 6, speed = 2.1) => {
  const t = frame - at;
  if (t < 0) return 0;
  return Math.exp(-t / decay) * Math.sin(t / speed) * amp;
};

export const PaperLines: React.FC<{ color?: string; line?: string }> = ({ color = C.cream, line = "rgba(27,22,71,0.07)" }) => {
  const { u } = useLayout();
  const gap = 64 * u;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: color,
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${gap - 2 * u}px, ${line} ${gap - 2 * u}px, ${line} ${gap}px)`,
      }}
    />
  );
};

type PoseKey = { at: number; pose: string };

/**
 * Mivo as a flat cut-out: pops in, squashes on landing and on every pose
 * change, breathes while idle. Anchored at bottom-centre (x, y).
 */
export const Mivo: React.FC<{
  poses: PoseKey[];
  x: number;
  y: number;
  h: number;
  enterAt?: number;
  from?: "bottom" | "right" | "left" | "none";
  flip?: boolean;
  exitAt?: number;
  hopY?: number;
  style?: React.CSSProperties;
}> = ({ poses, x, y, h, enterAt = 0, from = "bottom", flip = false, exitAt, hopY = 0, style }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  const enter = spring({ frame: frame - enterAt, fps, config: { damping: 13, stiffness: 170, mass: 0.9 } });
  const current = [...poses].reverse().find((p) => frame >= p.at) ?? poses[0];
  const landAt = enterAt + 9;
  const squash = wobble(frame, landAt, 0.16) + wobble(frame, current.at === poses[0].at ? -999 : current.at, 0.11);
  const breathe = Math.sin(frame / 8) * 0.012;
  let dx = 0;
  let dy = 0;
  if (from === "bottom") dy = (1 - enter) * h * 1.15;
  if (from === "right") dx = (1 - enter) * (width - x + h * 0.4);
  if (from === "left") dx = -(1 - enter) * (x + h * 0.4);
  // small airborne arc on entry
  const arc = from === "none" ? 0 : Math.sin(Math.min(1, enter) * Math.PI) * h * 0.18;
  let exit = 0;
  if (exitAt !== undefined) exit = prog(frame, exitAt, 10, Easing.in(Easing.cubic));
  if (frame < enterAt) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        height: h,
        transform: `translate(-50%, -100%) translate(${dx}px, ${dy - arc - hopY + exit * h * 1.3}px) scale(${(flip ? -1 : 1) * (1 + squash)}, ${1 - squash + breathe})`,
        transformOrigin: "50% 100%",
        ...style,
      }}
    >
      <Img src={staticFile(`mivo/${current.pose}.webp`)} style={{ height: h, display: "block" }} />
    </div>
  );
};

type ScreenKey = { at: number; src: string };

/** Phone body around app screens; new screens slide up with a motion blur. */
export const Phone: React.FC<{ screens: ScreenKey[]; x: number; y: number; w: number; rotate?: number; style?: React.CSSProperties }> = ({
  screens,
  x,
  y,
  w,
  rotate = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const h = w * (1540 / 720) + w * 0.06;
  const idx = Math.max(0, screens.findLastIndex((s) => frame >= s.at));
  const cur = screens[idx];
  const prev = idx > 0 ? screens[idx - 1] : null;
  const t = frame - cur.at;
  // short flashes (<=3 frames apart) cut hard, longer swaps slide
  const next = screens[idx + 1];
  const isFlash = (next && next.at - cur.at <= 4) || (prev && cur.at - prev.at <= 4);
  const p = isFlash ? 1 : interpolate(t, [0, 9], [0, 1], { ...clamp, easing: easeOut });
  const pad = w * 0.03;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
        borderRadius: w * 0.13,
        background: C.ink,
        padding: pad,
        boxSizing: "border-box",
        ...sticker(u, "rgba(27,22,71,0.9)", 0),
        boxShadow: `${14 * u}px ${16 * u}px 0 rgba(27,22,71,0.25)`,
        ...style,
      }}
    >
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: w * 0.1, overflow: "hidden", background: C.cream }}>
        {prev && p < 1 ? <Img src={staticFile(prev.src)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : null}
        <Img
          src={staticFile(cur.src)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `translateY(${(1 - p) * 35}%) scale(${1 + (1 - p) * 0.06})`,
            filter: p < 1 ? `blur(${(1 - p) * 14 * u}px)` : undefined,
          }}
        />
        {/* speaker slot */}
        <div
          style={{
            position: "absolute",
            top: w * 0.025,
            left: "50%",
            width: w * 0.05,
            height: w * 0.05,
            borderRadius: 999,
            background: C.ink,
            transform: "translateX(-50%)",
          }}
        />
      </div>
    </div>
  );
};

/** Marker stripe that draws in behind a word. */
export const Highlight: React.FC<{ p: number; color?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  p,
  color = C.sun,
  children,
  style,
}) => (
  <span style={{ position: "relative", display: "inline-block", ...style }}>
    <span
      style={{
        position: "absolute",
        left: "-0.12em",
        right: "-0.12em",
        top: "0.18em",
        bottom: "0.02em",
        background: color,
        transform: `scaleX(${p}) rotate(-1.5deg)`,
        transformOrigin: "0% 50%",
        borderRadius: "0.08em",
        zIndex: 0,
      }}
    />
    <span style={{ position: "relative", zIndex: 1 }}>{children}</span>
  </span>
);

/** Simple check / cross glyphs drawn in SVG (no emoji fonts in render). */
export const Tick: React.FC<{ size: number; color?: string }> = ({ size, color = C.mint }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <circle cx="20" cy="20" r="18" fill={color} stroke={C.ink} strokeWidth="3" />
    <path d="M12 21 l6 6 l11 -13" fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Cross: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <circle cx="20" cy="20" r="18" fill={C.flame} stroke={C.ink} strokeWidth="3" />
    <path d="M14 14 l12 12 M26 14 l-12 12" fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
  </svg>
);
