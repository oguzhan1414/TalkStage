// Building blocks for "A Day with Mivo" (9:16, 30 fps). Every video is a list
// of shots (the user's illustrations) with overlays placed in the image's own
// 0–1 coordinates, so labels stay on the thing they name while the camera moves.
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, easeOut, prog } from "../lib/parts";
import { C, F, sticker, useLayout } from "../lib/theme";

const IMG_W = 1080;
const IMG_H = 1080 * (1376 / 768); // the illustrations are 768×1376

type ShotCtx = { scale: number };
const Ctx = createContext<ShotCtx>({ scale: 1 });

export type Enter = "cut" | "pop" | "whip" | "drop";

/**
 * One illustration filling the frame, with a slow camera move (from→to scale
 * around focus fx/fy), optional shake, and enter/exit transitions. `dur` is the
 * Sequence length so the exit can run in the last frames.
 */
export const Shot: React.FC<{
  src: string;
  dur: number;
  kb?: [number, number, number, number]; // scaleFrom, scaleTo, focusX, focusY
  enter?: Enter;
  exitWhip?: boolean;
  shake?: (f: number) => { x: number; y: number; r?: number };
  children?: React.ReactNode;
}> = ({ src, dur, kb = [1.02, 1.08, 0.5, 0.5], enter = "cut", exitWhip = false, shake, children }) => {
  const frame = useCurrentFrame();
  const { fps, height } = useLayout();
  const [s0, s1, fx, fy] = kb;
  let scale = interpolate(frame, [0, dur], [s0, s1], { ...clamp, easing: easeInOut });
  let x = 0;
  let y = 0;
  let opacity = 1;
  let blur = 0;
  if (enter === "pop") {
    const sp = spring({ frame, fps, config: { damping: 13, stiffness: 190 } });
    scale *= 1.07 - 0.07 * sp;
    opacity = prog(frame, 0, 4);
  }
  if (enter === "drop") {
    const sp = spring({ frame, fps, config: { damping: 10, stiffness: 160 } });
    y = (1 - sp) * -140;
    scale *= 1 + (1 - sp) * 0.05;
    opacity = prog(frame, 0, 3);
  }
  if (enter === "whip") {
    const p = prog(frame, 0, 9, easeOut);
    x = (1 - p) * IMG_W;
    blur = (1 - p) * 26;
  }
  if (exitWhip) {
    const p = prog(frame, dur - 9, 9, easeInOut);
    x -= p * IMG_W;
    blur = Math.max(blur, p * 26);
  }
  const sh = shake ? shake(frame) : { x: 0, y: 0, r: 0 };
  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: (height - IMG_H) / 2,
          width: IMG_W,
          height: IMG_H,
          transform: `translate(${x + sh.x}px, ${y + sh.y}px) rotate(${sh.r ?? 0}deg) scale(${scale})`,
          transformOrigin: `${fx * 100}% ${fy * 100}%`,
          filter: blur > 0.5 ? `blur(${blur}px)` : undefined,
        }}
      >
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", display: "block" }} />
        <Ctx.Provider value={{ scale }}>{children}</Ctx.Provider>
      </div>
    </AbsoluteFill>
  );
};

/** Places children at an image point; counter-scales so text keeps its size. */
export const At: React.FC<{ x: number; y: number; children: React.ReactNode }> = ({ x, y, children }) => {
  const { scale } = useContext(Ctx);
  return (
    <div style={{ position: "absolute", left: x * IMG_W, top: y * IMG_H, width: 0, height: 0 }}>
      <div style={{ transform: `scale(${1 / scale})`, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
};

const TAG_COLORS = { sun: C.sun, mint: C.mint, sky: C.sky, bubble: C.bubble, lilac: C.lilac };

/** Vocabulary sticker: a dot on the thing, a short line, a pill with the word. */
export const VocabTag: React.FC<{
  x: number;
  y: number;
  at: number;
  text: string;
  dx?: number;
  dy?: number;
  color?: keyof typeof TAG_COLORS;
  until?: number;
}> = ({ x, y, at, text, dx = 160, dy = -140, color = "sun", until }) => {
  const frame = useCurrentFrame();
  const { fps } = useLayout();
  if (frame < at || (until !== undefined && frame > until + 8)) return null;
  const sp = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 220 } });
  const out = until !== undefined ? prog(frame, until, 8) : 0;
  const wiggle = Math.sin((frame - at) / 7) * 2;
  const line = prog(frame, at, 6);
  return (
    <At x={x} y={y}>
      <svg width={1} height={1} style={{ position: "absolute", overflow: "visible" }}>
        <line x1={0} y1={0} x2={dx * line} y2={dy * line} stroke={C.ink} strokeWidth={6} strokeLinecap="round" opacity={1 - out} />
        <circle cx={0} cy={0} r={12 * sp * (1 - out)} fill={C.white} stroke={C.ink} strokeWidth={5} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: dx,
          top: dy,
          transform: `translate(-50%, -50%) scale(${sp * (1 - out)}) rotate(${(dx > 0 ? -4 : 4) + wiggle}deg)`,
          background: TAG_COLORS[color],
          borderRadius: 999,
          padding: "10px 30px 14px",
          fontFamily: F.poster,
          fontSize: 58,
          color: C.ink,
          whiteSpace: "nowrap",
          ...sticker(1, C.ink, 5),
        }}
      >
        {text}
      </div>
    </At>
  );
};

/** Persistent time-of-day tag (series continuity). */
export const ClockTag: React.FC<{ time: string; label: string }> = ({ time, label }) => {
  const frame = useCurrentFrame();
  const { fps } = useLayout();
  const sp = spring({ frame: frame - 4, fps, config: { damping: 12, stiffness: 180 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 50,
        top: 230,
        display: "flex",
        alignItems: "center",
        gap: 16,
        background: C.white,
        borderRadius: 999,
        padding: "10px 28px 10px 14px",
        fontFamily: F.body,
        fontWeight: 800,
        fontSize: 40,
        color: C.ink,
        transform: `translateX(${(1 - sp) * -420}px)`,
        ...sticker(1, C.ink, 5),
        boxShadow: `6px 6px 0 ${C.ink}`,
      }}
    >
      <svg width={52} height={52} viewBox="0 0 52 52">
        <circle cx={26} cy={26} r={21} fill={C.sun} stroke={C.ink} strokeWidth={4} />
        <line x1={26} y1={26} x2={26} y2={13} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
        <line x1={26} y1={26} x2={26 + 9 * Math.cos(frame / 20)} y2={26 + 9 * Math.sin(frame / 20)} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      </svg>
      <span>{time}</span>
      <span style={{ opacity: 0.35 }}>·</span>
      <span>{label}</span>
    </div>
  );
};

/** Big hook question at the top, words popping in. */
export const Hook: React.FC<{ lines: string[]; at: number; until: number; mark?: string }> = ({ lines, at, until, mark }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  if (frame < at || frame > until + 10) return null;
  const out = prog(frame, until, 10);
  let k = 0;
  return (
    <div style={{ position: "absolute", top: 340, left: 0, width, textAlign: "center", opacity: 1 - out, transform: `translateY(${-out * 40}px)` }}>
      <div
        style={{
          display: "inline-block",
          background: C.white,
          borderRadius: 36,
          padding: "26px 40px 30px",
          maxWidth: 940,
          ...sticker(1, C.ink, 6),
        }}
      >
        {lines.map((line, li) => (
          <div key={li} style={{ fontFamily: F.poster, fontSize: 78, lineHeight: 1.08, color: C.ink }}>
            {line.split(" ").map((w, wi) => {
              const idx = k++;
              const sp = spring({ frame: frame - at - idx * 3, fps, config: { damping: 10, stiffness: 240 } });
              const isMark = mark && w.replace(/[^\w]/g, "") === mark;
              return (
                <span
                  key={wi}
                  style={{
                    display: "inline-block",
                    marginRight: "0.25em",
                    transform: `translateY(${(1 - sp) * 40}px) scale(${0.5 + 0.5 * sp})`,
                    opacity: Math.min(1, sp * 1.5),
                    background: isMark ? C.sun : undefined,
                    borderRadius: 12,
                    padding: isMark ? "0 10px" : undefined,
                  }}
                >
                  {w}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Subtitle with word-by-word highlight (karaoke). Timing is a reading pace
 * until a voice-over exists; then `words` get real start frames.
 */
export const Caption: React.FC<{ text: string; at: number; until: number; pace?: number; wobbly?: boolean; y?: number; starts?: number[] }> = ({
  text,
  at,
  until,
  pace = 7,
  wobbly = false,
  y = 1380,
  starts,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  if (frame < at || frame > until + 8) return null;
  const sp = spring({ frame: frame - at, fps, config: { damping: 12, stiffness: 200 } });
  const out = prog(frame, until, 8);
  const words = text.split(" ");
  const current = starts ? starts.filter((st) => frame >= at + st - 1).length - 1 : Math.floor((frame - at - 4) / pace);
  return (
    <div style={{ position: "absolute", top: y, left: 0, width, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth: 940,
          background: C.white,
          borderRadius: 30,
          padding: "18px 34px 22px",
          textAlign: "center",
          transform: `scale(${(0.7 + 0.3 * sp) * (1 - out * 0.3)})`,
          opacity: Math.min(1, sp * 2) * (1 - out),
          ...sticker(1, C.ink, 5),
        }}
      >
        {words.map((w, i) => {
          const active = i === current;
          const said = i <= current;
          const wob = wobbly ? Math.sin(frame / 2.5 + i * 1.7) * 4 : 0;
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                fontFamily: F.body,
                fontWeight: 800,
                fontSize: 66,
                lineHeight: 1.15,
                color: said ? C.ink : "rgba(27,22,71,0.35)",
                background: active ? C.sun : "transparent",
                borderRadius: 12,
                padding: "0 8px",
                margin: "0 2px",
                transform: `rotate(${wob}deg) translateY(${active ? -4 : 0}px)`,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** Soap bubbles rising from an image point. */
export const Bubbles: React.FC<{ x: number; y: number; at: number; until: number; count?: number }> = ({ x, y, at, until, count = 14 }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame > until) return null;
  return (
    <At x={x} y={y}>
      {Array.from({ length: count }).map((_, i) => {
        const life = 40 + (i % 5) * 8;
        const t = ((frame - at + i * 7) % life) / life;
        const bx = Math.sin(i * 2.3 + t * 5) * 60 + ((i % 3) - 1) * 50;
        const by = -t * 420;
        const r = 10 + (i % 4) * 7;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: bx - r,
              top: by - r,
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              border: `4px solid ${C.ink}`,
              background: "rgba(255,255,255,0.75)",
              opacity: Math.sin(t * Math.PI),
            }}
          />
        );
      })}
    </At>
  );
};

/** Ringing / buzzing lines around a point. */
export const RingLines: React.FC<{ x: number; y: number; at: number; until: number; size?: number }> = ({ x, y, at, until, size = 90 }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame > until) return null;
  const on = Math.floor((frame - at) / 3) % 2 === 0;
  return (
    <At x={x} y={y}>
      <svg width={1} height={1} style={{ position: "absolute", overflow: "visible" }}>
        {[-1, 1].map((side) =>
          [0, 1].map((k) => {
            const r = size + k * 34 + (on ? 6 : 0);
            const a0 = side > 0 ? -0.6 : Math.PI - 0.6;
            const a1 = a0 + 1.2;
            return (
              <path
                key={`${side}${k}`}
                d={`M ${Math.cos(a0) * r} ${Math.sin(a0) * r} A ${r} ${r} 0 0 1 ${Math.cos(a1) * r} ${Math.sin(a1) * r}`}
                fill="none"
                stroke={C.ink}
                strokeWidth={8}
                strokeLinecap="round"
              />
            );
          }),
        )}
      </svg>
    </At>
  );
};

/** Burst of foam/sparkle particles. */
export const Burst: React.FC<{ x: number; y: number; at: number; color?: string; count?: number }> = ({ x, y, at, color = C.white, count = 16 }) => {
  const frame = useCurrentFrame();
  const t = (frame - at) / 22;
  if (t < 0 || t > 1) return null;
  return (
    <At x={x} y={y}>
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 + i;
        const d = easeOut(t) * (160 + (i % 4) * 50);
        const r = (18 + (i % 3) * 8) * (1 - t * 0.6);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: Math.cos(a) * d - r,
              top: Math.sin(a) * d - r + t * t * 120,
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              background: color,
              border: `4px solid ${C.ink}`,
              opacity: 1 - t,
            }}
          />
        );
      })}
    </At>
  );
};

/** End-of-video question to the viewer. */
export const QuestionCard: React.FC<{ question: string; prompt: string; at: number; until: number; promptAt?: number }> = ({ question, prompt, at, until, promptAt }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  if (frame < at || frame > until + 8) return null;
  const sp = spring({ frame: frame - at, fps, config: { damping: 11, stiffness: 170 } });
  const sp2 = spring({ frame: frame - (promptAt ?? at + 14), fps, config: { damping: 10, stiffness: 200 } });
  const bounce = Math.abs(Math.sin((frame - at) / 6)) * 22;
  const out = prog(frame, until, 8);
  return (
    <div style={{ position: "absolute", top: 1180, left: 0, width, display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - out }}>
      <div
        style={{
          background: C.sun,
          borderRadius: 36,
          padding: "26px 44px 30px",
          maxWidth: 920,
          textAlign: "center",
          fontFamily: F.poster,
          fontSize: 80,
          lineHeight: 1.05,
          color: C.ink,
          whiteSpace: "pre-line",
          transform: `scale(${sp}) rotate(${-2 * sp}deg)`,
          ...sticker(1, C.ink, 6),
        }}
      >
        {question}
      </div>
      <div
        style={{
          marginTop: 26,
          display: "flex",
          alignItems: "center",
          gap: 18,
          background: C.white,
          borderRadius: 999,
          padding: "12px 30px",
          fontFamily: F.body,
          fontWeight: 800,
          fontSize: 48,
          color: C.ink,
          transform: `scale(${sp2})`,
          ...sticker(1, C.ink, 5),
        }}
      >
        <svg width={50} height={50} viewBox="0 0 50 50">
          <path d="M8 10 h34 a4 4 0 0 1 4 4 v18 a4 4 0 0 1 -4 4 h-18 l-10 8 v-8 h-6 a4 4 0 0 1 -4 -4 v-18 a4 4 0 0 1 4 -4 z" fill={C.mint} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        </svg>
        {prompt}
      </div>
      <svg width={70} height={90} viewBox="0 0 70 90" style={{ marginTop: 10 + bounce, opacity: sp2 }}>
        <path d="M35 6 V70 M12 48 L35 74 L58 48" fill="none" stroke={C.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

/** Phone notification banner sliding down. */
export const Notification: React.FC<{ from: string; text: string; at: number; color?: string; icon?: React.ReactNode }> = ({
  from,
  text,
  at,
  color = C.flame,
  icon,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  if (frame < at) return null;
  const sp = spring({ frame: frame - at, fps, config: { damping: 12, stiffness: 180 } });
  return (
    <div style={{ position: "absolute", top: 330, left: 0, width, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
          width: 860,
          background: C.white,
          borderRadius: 34,
          padding: "22px 30px",
          transform: `translateY(${(1 - sp) * -360}px) rotate(${(1 - sp) * -6}deg)`,
          ...sticker(1, C.ink, 5),
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            background: color,
            border: `5px solid ${C.ink}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: F.poster,
            fontSize: 54,
            color: C.white,
            flexShrink: 0,
          }}
        >
          {from[0]}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 38, color: C.ink, opacity: 0.6 }}>{from}</div>
          <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 60, color: C.ink, lineHeight: 1.1 }}>{text}</div>
        </div>
        {icon}
      </div>
    </div>
  );
};

/** "Next: …" teaser at the very end. */
export const NextCard: React.FC<{ text: string; at: number }> = ({ text, at }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useLayout();
  if (frame < at) return null;
  const sp = spring({ frame: frame - at, fps, config: { damping: 12, stiffness: 170 } });
  return (
    <div style={{ position: "absolute", top: 1440, left: 0, width, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          background: C.violet,
          color: C.white,
          borderRadius: 999,
          padding: "20px 46px 24px",
          fontFamily: F.poster,
          fontSize: 66,
          transform: `translateY(${(1 - sp) * 260}px) rotate(-2deg)`,
          ...sticker(1, C.ink, 6),
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Little coffee cup glyph (no emoji fonts in render). */
export const CupIcon: React.FC<{ size?: number }> = ({ size = 90 }) => (
  <svg width={size} height={size} viewBox="0 0 90 90">
    <path d="M30 22 q4 -8 0 -14 M45 22 q4 -8 0 -14" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
    <path d="M14 30 h52 v22 a22 22 0 0 1 -22 22 h-8 a22 22 0 0 1 -22 -22 z" fill={C.cream} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
    <path d="M66 36 h6 a10 10 0 0 1 0 20 h-7" fill="none" stroke={C.ink} strokeWidth={5} />
  </svg>
);
