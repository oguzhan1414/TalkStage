import React from "react";
import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame } from "remotion";
import { Copy, LEVELS, MISTAKES } from "../../lib/copy";
import { Highlight, Mivo, PaperLines, easeInOut, prog } from "../../lib/parts";
import { C, F, sticker, useLayout } from "../../lib/theme";

// Mistakes drop into a pile, line up as an A1→C2 staircase and turn into the
// right sentence; Mivo hops to the top; a violet iris opens from Mivo.
const T = { fall: 4, fallGap: 7, arrange: 60, fixText: 80, hop: 100, hopGap: 8, iris: 146, end: 166 };
export const STEPS_FRAMES = T.end;

export const Steps: React.FC<{ copy: Copy }> = ({ copy }) => {
  const frame = useCurrentFrame();
  const { u, vertical, width, height, fps } = useLayout();

  const W = (vertical ? 350 : 330) * u;
  const H = (vertical ? 112 : 100) * u;
  const left = (vertical ? 60 : 170) * u;
  const span = (vertical ? 960 : 1580) * u;
  const dx = (span - W) / 5;
  const baseTop = (vertical ? 1640 : 965) * u;
  const dy = (vertical ? 150 : 108) * u;

  const stairX = (i: number) => left + W / 2 + i * dx;
  const stairY = (i: number) => baseTop - i * dy;
  const pileX = (i: number) => width / 2 + (i % 2 === 0 ? -1 : 1) * 14 * u;
  const pileY = (i: number) => baseTop - i * H * 0.98;

  const arrange = prog(frame, T.arrange, 26, easeInOut);
  const fixText = prog(frame, T.fixText, 12);

  const title = prog(frame, 6, 12);
  const marker = prog(frame, 22, 12);

  // Mivo's path up the steps
  const hopT = (frame - T.hop) / T.hopGap;
  const step = Math.max(0, Math.min(5, Math.floor(hopT)));
  const frac = Math.max(0, Math.min(1, hopT - step));
  const atTop = hopT >= 5;
  const fromI = step;
  const toI = atTop ? 5 : step + 1;
  const ease = Easing.inOut(Easing.quad)(frac);
  const mx = atTop ? stairX(5) : interpolate(ease, [0, 1], [stairX(fromI), stairX(toI)]);
  const my = atTop ? stairY(5) : interpolate(ease, [0, 1], [stairY(fromI), stairY(toI)]);
  const arc = atTop ? 0 : Math.sin(frac * Math.PI) * 90 * u;
  const mivoH = (vertical ? 400 : 330) * u;

  const iris = prog(frame, T.iris, 18, Easing.in(Easing.cubic));
  const irisR = iris * Math.hypot(width, height) * 1.1;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <PaperLines />
      <div
        lang="tr"
        style={{
          position: "absolute",
          top: (vertical ? 260 : 70) * u,
          left: vertical ? 0 : left,
          width: vertical ? width : span,
          textAlign: vertical ? "center" : "left",
          fontFamily: F.poster,
          fontSize: (vertical ? 128 : 112) * u,
          lineHeight: 1.02,
          color: C.ink,
          opacity: title,
          transform: `translateY(${(1 - title) * 40 * u}px)`,
        }}
      >
        {copy.stepsPre}
        {vertical ? <br /> : " "}
        <Highlight p={marker}>{copy.stepsKey}</Highlight>
      </div>

      {MISTAKES.map(([wrong, right], i) => {
        const fallAt = T.fall + i * T.fallGap;
        const s = spring({ frame: frame - fallAt, fps, config: { damping: 11, stiffness: 140, mass: 1.1 } });
        if (frame < fallAt) return null;
        const pileRot = ((i * 37) % 9) - 4;
        const x = interpolate(arrange, [0, 1], [pileX(i), stairX(i)]);
        const yTop = interpolate(arrange, [0, 1], [pileY(i), stairY(i)]);
        const y = yTop - (1 - s) * (height * 0.9);
        const rot = interpolate(arrange, [0, 1], [pileRot, 0]);
        const bg = interpolateColors(fixText, [0, 1], [C.white, C.mint]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: W,
              height: H,
              transform: `translateX(-50%) rotate(${rot}deg)`,
              background: bg,
              borderRadius: 26 * u,
              ...sticker(u, C.ink, 5),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: F.body,
              fontWeight: 800,
              fontSize: (vertical ? 44 : 40) * u,
              color: C.ink,
              boxSizing: "border-box",
            }}
          >
            {/* level tag */}
            <div
              style={{
                position: "absolute",
                top: -26 * u,
                left: 18 * u,
                padding: `${2 * u}px ${14 * u}px`,
                borderRadius: 999,
                background: C.violet,
                color: C.white,
                fontSize: 26 * u,
                border: `${4 * u}px solid ${C.ink}`,
                opacity: arrange,
                transform: `scale(${arrange})`,
              }}
            >
              {LEVELS[i]}
            </div>
            <span style={{ position: "absolute", opacity: 1 - fixText, whiteSpace: "nowrap" }}>
              <span style={{ textDecoration: `line-through ${C.flame} ${6 * u}px` }}>{wrong}</span>
            </span>
            <span style={{ position: "absolute", opacity: fixText, transform: `scale(${0.8 + 0.2 * fixText})`, whiteSpace: "nowrap" }}>{right}</span>
          </div>
        );
      })}

      {frame >= T.hop ? (
        <Mivo
          poses={[
            { at: 0, pose: "idle" },
            { at: T.hop + T.hopGap * 5, pose: "success" },
          ]}
          enterAt={T.hop - 8}
          from="none"
          x={mx}
          y={my}
          hopY={arc}
          h={mivoH}
        />
      ) : null}

      {iris > 0 ? (
        <div
          style={{
            position: "absolute",
            left: stairX(5) - irisR,
            top: stairY(5) - mivoH / 2 - irisR,
            width: irisR * 2,
            height: irisR * 2,
            borderRadius: "50%",
            background: C.violet,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

