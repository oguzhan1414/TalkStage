// Hand-made look for the Zeynep study vlog: washi-tape labels and pen marks
// that point at the moment on screen (circle around an answer, wavy underline,
// tick, stars). Marks are drawn in the recording's own coordinates so they move
// with any zoom or phone composite around them.
import React from "react";
import { Easing, spring, useCurrentFrame } from "remotion";
import { prog } from "../lib/parts";
import { F } from "../lib/theme";

const FPS = 30;

const TAPES = ["#F7C6D0", "#BFE3D0", "#F9E3A3", "#C9D7F2", "#E3D3F5"];

/** A strip of washi tape with handwriting on it; torn ends, slight tilt, pops on. */
export const Washi: React.FC<{ text: string; x: number; y: number; at?: number; rot?: number; tone?: number; size?: number }> = ({
  text,
  x,
  y,
  at = 0,
  rot = -3,
  tone = 0,
  size = 66,
}) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 11, stiffness: 240 } });
  const color = TAPES[tone % TAPES.length];
  // torn edges: a zig-zag clip path on both ends
  const teeth = 7;
  const left = Array.from({ length: teeth + 1 }, (_, i) => `${i % 2 ? 2.2 : 0}% ${(i / teeth) * 100}%`).join(",");
  const right = Array.from({ length: teeth + 1 }, (_, i) => `${i % 2 ? 97.8 : 100}% ${100 - (i / teeth) * 100}%`).join(",");
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${0.7 + 0.3 * sp})`,
        opacity: Math.min(1, sp * 2),
        filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.35))",
      }}
    >
      <div
        style={{
          background: color,
          opacity: 0.94,
          padding: "10px 46px 16px",
          clipPath: `polygon(${left},${right})`,
          backgroundImage: "repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 6px, rgba(255,255,255,0) 6px 14px)",
          fontFamily: F.hand,
          fontSize: size,
          lineHeight: 1.05,
          color: "#2a1d14",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </div>
  );
};

export type Mark =
  | { type: "circle"; x: number; y: number; w: number; h: number; at: number; color?: string }
  | { type: "underline"; x: number; y: number; w: number; at: number; color?: string }
  | { type: "check"; x: number; y: number; at: number; size?: number; color?: string }
  | { type: "stars"; x: number; y: number; at: number; color?: string }
  | { type: "highlight"; x: number; y: number; w: number; h: number; at: number; color?: string };

const PEN = "#E8456B";

/** Pen marks over the recording (coordinates in recording pixels, `k` = recording → layer scale). */
export const Marks: React.FC<{ marks: Mark[]; k: number; ox: number; oy: number }> = ({ marks, k, ox, oy }) => {
  const t = useCurrentFrame();
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => oy + y * k;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      {marks.map((m, i) => {
        if (t < m.at) return null;
        const p = prog(t, m.at, 12, Easing.out(Easing.quad));
        const col = m.color ?? PEN;
        const common = { fill: "none", stroke: col, strokeWidth: 9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p };
        if (m.type === "circle") {
          const cx = X(m.x + m.w / 2);
          const cy = Y(m.y + m.h / 2);
          const rx = (m.w * k) / 2 + 22;
          const ry = (m.h * k) / 2 + 18;
          // a slightly overlapping, wobbly hand-drawn loop
          const d = `M ${cx + rx * 0.9} ${cy - ry * 0.55} C ${cx + rx * 1.12} ${cy + ry * 0.7}, ${cx - rx * 0.4} ${cy + ry * 1.15}, ${cx - rx * 1.02} ${cy + ry * 0.2} C ${cx - rx * 1.2} ${cy - ry * 0.7}, ${cx + rx * 0.2} ${cy - ry * 1.25}, ${cx + rx * 1.05} ${cy - ry * 0.2}`;
          return <path key={i} d={d} {...common} />;
        }
        if (m.type === "highlight") {
          // a highlighter swipe: wide translucent stroke, slightly uneven
          const y0 = Y(m.y + m.h / 2);
          const x0 = X(m.x) - 8;
          const x1 = X(m.x + m.w) + 8;
          return (
            <path
              key={i}
              d={`M ${x0} ${y0 + 3} L ${x1} ${y0 - 4}`}
              fill="none"
              stroke={m.color ?? "#FFE74C"}
              strokeOpacity={0.5}
              strokeWidth={m.h * k * 1.15}
              strokeLinecap="square"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - p}
              style={{ mixBlendMode: "multiply" }}
            />
          );
        }
        if (m.type === "underline") {
          const x0 = X(m.x);
          const x1 = X(m.x + m.w);
          const y0 = Y(m.y);
          const n = 6;
          let d = `M ${x0} ${y0}`;
          for (let j = 1; j <= n; j++) {
            const xa = x0 + ((x1 - x0) * (j - 0.5)) / n;
            const xb = x0 + ((x1 - x0) * j) / n;
            d += ` Q ${xa} ${y0 + (j % 2 ? 12 : -12)} ${xb} ${y0}`;
          }
          return <path key={i} d={d} {...common} strokeWidth={7} />;
        }
        if (m.type === "check") {
          const s = (m.size ?? 70) / 70;
          const x0 = X(m.x);
          const y0 = Y(m.y);
          const d = `M ${x0 - 30 * s} ${y0} L ${x0 - 8 * s} ${y0 + 26 * s} L ${x0 + 36 * s} ${y0 - 34 * s}`;
          return <path key={i} d={d} {...common} strokeWidth={11} />;
        }
        // stars: three little sparkles around a point
        const sp = spring({ frame: t - m.at, fps: FPS, config: { damping: 8, stiffness: 260 } });
        return (
          <g key={i} transform={`translate(${X(m.x)} ${Y(m.y)})`}>
            {[
              [-70, -40, 1],
              [70, -60, 0.8],
              [60, 40, 0.65],
            ].map(([dx, dy, sc], j) => (
              <path
                key={j}
                transform={`translate(${dx} ${dy}) scale(${sp * sc}) rotate(${(t - m.at) * 2})`}
                d="M0 -26 Q4 -4 26 0 Q4 4 0 26 Q-4 4 -26 0 Q-4 -4 0 -26 Z"
                fill={col === PEN ? "#FFE08A" : col}
                stroke="#fff"
                strokeWidth={3}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
};

/** A yellow sticky note with handwriting, slapped onto the screen. */
export const Sticky: React.FC<{ lines: string[]; at: number; x: number; y: number; rot?: number }> = ({ lines, at, x, y, rot = 5 }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 13, stiffness: 220 } });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 400,
        padding: "34px 30px 30px",
        background: "linear-gradient(180deg, #FFF08A 0%, #FDE56B 100%)",
        boxShadow: "0 14px 28px rgba(0,0,0,0.32), inset 0 -10px 18px rgba(0,0,0,0.05)",
        transform: `rotate(${rot}deg) scale(${1.25 - 0.25 * sp})`,
        opacity: Math.min(1, sp * 2.5),
        transformOrigin: "50% 0",
        fontFamily: F.hand,
        fontSize: 54,
        lineHeight: 1.2,
        color: "#2a1d14",
      }}
    >
      <div style={{ position: "absolute", left: 120, top: -18, width: 160, height: 40, background: "rgba(255,255,255,0.55)", transform: "rotate(-3deg)" }} />
      {lines.map((l) => (
        <div key={l} style={{ whiteSpace: "nowrap" }}>
          {l}
        </div>
      ))}
    </div>
  );
};
