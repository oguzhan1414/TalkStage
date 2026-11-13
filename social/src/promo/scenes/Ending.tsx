import React from "react";
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame } from "remotion";
import { Copy } from "../../lib/copy";
import { Highlight, Mivo, prog } from "../../lib/parts";
import { C, F, sticker, useLayout } from "../../lib/theme";

export const ENDING_FRAMES = 124;

const BURST = [C.sun, C.mint, C.bubble, C.sky, C.flame, C.lilac];

export const Ending: React.FC<{ copy: Copy }> = ({ copy }) => {
  const frame = useCurrentFrame();
  const { u, vertical, width, height, fps } = useLayout();

  const mark = spring({ frame: frame - 4, fps, config: { damping: 11, stiffness: 160 } });
  const lines = [copy.taglinePre, copy.taglineKey, copy.taglinePost].filter(Boolean);
  const marker = prog(frame, 30, 12);
  const cta = spring({ frame: frame - 36, fps, config: { damping: 12, stiffness: 170 } });
  const cast = spring({ frame: frame - 18, fps, config: { damping: 16, stiffness: 110 } });

  const colLeft = vertical ? 0 : 140 * u;
  const colWidth = vertical ? width : 900 * u;
  const align = vertical ? "center" : "left";

  const castW = (vertical ? 1000 : 860) * u;
  const castH = castW * (714 / 980);

  return (
    <AbsoluteFill style={{ backgroundColor: C.violet, overflow: "hidden" }}>
      {/* sticker burst */}
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.2;
        const s = spring({ frame: frame - (i % 4), fps, config: { damping: 18, stiffness: 60 } });
        const dist = (vertical ? 760 : 900) * u * s + frame * 1.5 * u;
        const cx = vertical ? width / 2 : 560 * u;
        const cy = vertical ? 520 * u : height / 2;
        const sz = (50 + (i % 4) * 22) * u;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx + Math.cos(a) * dist - sz / 2,
              top: cy + Math.sin(a) * dist - sz / 4,
              width: sz,
              height: sz * 0.5,
              borderRadius: 12 * u,
              background: BURST[i % BURST.length],
              border: `${4 * u}px solid ${C.ink}`,
              transform: `rotate(${a * 57 + frame * (i % 2 ? 2 : -2)}deg) scale(${s})`,
              opacity: 0.9,
            }}
          />
        );
      })}

      <div style={{ position: "absolute", left: colLeft, width: colWidth, top: (vertical ? 210 : 140) * u, textAlign: align }}>
        <Img
          src={staticFile("brand/wordmark-white.png")}
          style={{
            width: (vertical ? 560 : 500) * u,
            transform: `scale(${mark}) rotate(${(1 - mark) * -8}deg)`,
            transformOrigin: vertical ? "50% 50%" : "0% 50%",
          }}
        />
        <div
          lang="tr"
          style={{
            fontFamily: F.poster,
            fontSize: (vertical ? 118 : 104) * u,
            lineHeight: 1.04,
            color: C.white,
            marginTop: 30 * u,
            WebkitTextStroke: `${2 * u}px ${C.ink}`,
            textShadow: `${6 * u}px ${6 * u}px 0 ${C.ink}`,
          }}
        >
          {lines.map((l, i) => {
            const p = spring({ frame: frame - 14 - i * 5, fps, config: { damping: 12, stiffness: 180 } });
            return (
              <div key={i} style={{ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 60 * u}px)` }}>
                {l === copy.taglineKey ? (
                  <Highlight p={marker} color={C.flame}>
                    {l}
                  </Highlight>
                ) : (
                  l
                )}
              </div>
            );
          })}
        </div>
        <div
          style={{
            display: "inline-flex",
            flexDirection: "column",
            alignItems: vertical ? "center" : "flex-start",
            gap: 18 * u,
            marginTop: 40 * u,
            transform: `scale(${cta})`,
            transformOrigin: vertical ? "50% 0" : "0 0",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18 * u,
              background: C.sun,
              color: C.ink,
              fontFamily: F.body,
              fontWeight: 800,
              fontSize: (vertical ? 50 : 44) * u,
              padding: `${22 * u}px ${44 * u}px`,
              borderRadius: 999,
              ...sticker(u),
            }}
          >
            <svg width={40 * u} height={40 * u} viewBox="0 0 40 40">
              <path d="M10 6 L34 20 L10 34 Z" fill={C.ink} strokeLinejoin="round" stroke={C.ink} strokeWidth="4" />
            </svg>
            {copy.cta}
          </div>
          <div style={{ fontFamily: F.body, fontWeight: 600, fontSize: 32 * u, color: C.white, opacity: 0.85 }}>{copy.soon}</div>
        </div>
      </div>

      <Img
        src={staticFile("cast/lineup.webp")}
        style={{
          position: "absolute",
          width: castW,
          left: vertical ? (width - castW) / 2 - 40 * u : width - castW - 40 * u,
          top: height - castH * (vertical ? 0.92 : 0.95) + (1 - cast) * castH,
        }}
      />
      <Mivo
        poses={[{ at: 0, pose: "wave" }]}
        enterAt={28}
        from="right"
        x={vertical ? 900 * u : 1030 * u}
        y={height + 30 * u}
        h={(vertical ? 600 : 700) * u}
        hopY={Math.max(0, Math.sin(((frame - 80) / 12) * Math.PI)) * (frame > 80 && frame < 92 ? 50 * u : 0)}
      />
    </AbsoluteFill>
  );
};
