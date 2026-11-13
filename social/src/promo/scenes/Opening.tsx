import React from "react";
import { AbsoluteFill, interpolate, interpolateColors, spring, useCurrentFrame } from "remotion";
import { Copy } from "../../lib/copy";
import { Cross, Highlight, Mivo, PaperLines, Tick, clamp, easeInOut, prog } from "../../lib/parts";
import { C, F, sticker, useLayout } from "../../lib/theme";

// Frames (30 fps). Hook: the learner's sentence stutters and freezes.
// Fix: Mivo lands, the ice breaks, "am" is struck out, the card confirms.
const T = {
  tok: [6, 20, 24, 32, 42, 50], // I… | I | am | … | agree | ?
  freeze: 64,
  crack: 74,
  mivoIn: 108,
  shatter: 120,
  tidy: 132, // stutter tokens collapse
  strike: 150,
  drop: 166, // "am" collapses, ? → .
  marker: 182,
  card: 192,
  wipe: 242,
  end: 260,
};

const TOKENS = ["I…", "I", "am", "…", "agree", "?"];

export const Opening: React.FC<{ copy: Copy }> = ({ copy }) => {
  const frame = useCurrentFrame();
  const { u, vertical, width, height, fps } = useLayout();

  const fontSize = (vertical ? 132 : 150) * u;
  const frozen = prog(frame, T.freeze, 10) * (1 - prog(frame, T.shatter, 10));
  const nervous = frame < T.freeze ? 1 : 0;

  const sentenceTop = vertical ? 600 * u : 330 * u;
  const sentenceLeft = vertical ? 0 : 120 * u;
  const sentenceWidth = vertical ? width : 1150 * u;

  const collapse = (i: number) => {
    if (i === 0 || i === 3) return prog(frame, T.tidy, 12, easeInOut);
    if (i === 2) return prog(frame, T.drop, 12, easeInOut);
    return 0;
  };

  const inkColor = interpolateColors(frozen, [0, 1], [C.ink, C.iceInk]);
  const strikeP = prog(frame, T.strike, 9);
  const markerP = prog(frame, T.marker, 12);
  const qFlip = prog(frame, T.drop + 4, 8);

  // shake after the shatter
  const hit = frame >= T.shatter && frame < T.shatter + 10 ? Math.sin(frame * 3.1) * 10 * u * (1 - (frame - T.shatter) / 10) : 0;

  const capA = prog(frame, 14, 10);
  const capB = prog(frame, 44, 10);
  const capOut = 1 - prog(frame, T.mivoIn, 10);
  const fixNote = prog(frame, T.marker + 4, 12);

  const card = spring({ frame: frame - T.card, fps, config: { damping: 14, stiffness: 150 } });

  const wipe = prog(frame, T.wipe, 18, easeInOut);

  const capStyle: React.CSSProperties = {
    fontFamily: F.hand,
    fontSize: (vertical ? 76 : 70) * u,
    color: C.ink,
    lineHeight: 1.05,
  };

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <PaperLines />
      {/* frost wash */}
      <AbsoluteFill
        style={{
          opacity: frozen,
          background: `radial-gradient(ellipse at 50% ${(sentenceTop / height) * 100}%, ${C.ice} 0%, #CDEBFF 55%, #A9DBFF 100%)`,
        }}
      />
      {frozen > 0 ? <Frost frozen={frozen} /> : null}

      {/* hand-written hook */}
      <div
        style={{
          position: "absolute",
          left: vertical ? 0 : sentenceLeft,
          width: vertical ? width : sentenceWidth,
          top: vertical ? 330 * u : 150 * u,
          textAlign: vertical ? "center" : "left",
          opacity: capOut,
        }}
      >
        <div style={{ ...capStyle, opacity: capA, transform: `translateY(${(1 - capA) * 20 * u}px) rotate(-2deg)` }}>{copy.hookA}</div>
        <div style={{ ...capStyle, color: C.flame, opacity: capB, transform: `translateY(${(1 - capB) * 20 * u}px) rotate(-2deg)` }}>{copy.hookB}</div>
      </div>
      <div
        style={{
          position: "absolute",
          left: vertical ? 0 : sentenceLeft,
          width: vertical ? width : sentenceWidth,
          top: vertical ? 410 * u : 210 * u,
          textAlign: vertical ? "center" : "left",
          ...capStyle,
          opacity: fixNote * (1 - wipe),
          transform: `translateY(${(1 - fixNote) * 20 * u}px) rotate(-2deg)`,
        }}
      >
        {copy.fixNote}
      </div>

      {/* the sentence */}
      <div
        style={{
          position: "absolute",
          top: sentenceTop,
          left: sentenceLeft,
          width: sentenceWidth,
          display: "flex",
          justifyContent: vertical ? "center" : "flex-start",
          alignItems: "baseline",
          fontFamily: F.poster,
          fontSize,
          color: inkColor,
          lineHeight: 1,
          whiteSpace: "nowrap",
          transform: `translateX(${hit}px)`,
          textShadow: frozen > 0.01 ? `0 0 ${18 * u * frozen}px rgba(255,255,255,${0.9 * frozen})` : undefined,
        }}
      >
        {TOKENS.map((tok, i) => {
          const s = spring({ frame: frame - T.tok[i], fps, config: { damping: 9, stiffness: 220 } });
          if (frame < T.tok[i]) return <span key={i} style={{ display: "inline-block", width: 0 }} />;
          const c = collapse(i);
          const jitter = nervous ? Math.sin(frame * 1.7 + i * 2) * 3 * u : 0;
          const tilt = nervous ? Math.sin(frame * 0.9 + i) * 2 : 0;
          const isAgree = i === 4;
          const isQ = i === 5;
          const isAm = i === 2;
          const content = isQ ? (qFlip > 0.5 ? "." : "?") : tok;
          const qColor = isQ && qFlip > 0 ? interpolateColors(Math.sin(qFlip * Math.PI), [0, 1], [C.ink, C.mint]) : undefined;
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                // collapsing a token = shrinking its own font size, so its
                // width (and its em-based gap) close up exactly
                fontSize: `${1 - c}em`,
                marginLeft: i === 0 || i === 3 || isQ ? 0 : "0.28em",
                opacity: 1 - c,
                transform: `translateY(${jitter + (1 - s) * 40 * u}px) rotate(${tilt}deg) scale(${0.6 + 0.4 * s}, ${(isQ ? Math.abs(Math.cos(qFlip * Math.PI)) : 1) * (0.6 + 0.4 * s)})`,
                color: qColor,
                position: "relative",
              }}
            >
              {isAgree ? <Highlight p={markerP}>{content}</Highlight> : content}
              {isAm ? (
                <span
                  style={{
                    position: "absolute",
                    left: "-0.08em",
                    right: "-0.08em",
                    top: "0.42em",
                    height: "0.14em",
                    background: C.flame,
                    borderRadius: "0.07em",
                    transform: `scaleX(${strikeP}) rotate(-4deg)`,
                    transformOrigin: "0 50%",
                  }}
                />
              ) : null}
            </span>
          );
        })}
        {/* caret while typing */}
        {frame < T.freeze ? (
          <span
            style={{
              display: "inline-block",
              width: "0.08em",
              height: "0.9em",
              marginLeft: "0.1em",
              background: C.ink,
              opacity: Math.floor(frame / 8) % 2 === 0 ? 1 : 0,
            }}
          />
        ) : null}
      </div>

      {/* cracks over the frozen sentence */}
      {frozen > 0 ? <Cracks top={sentenceTop} left={sentenceLeft} w={sentenceWidth} h={fontSize * 1.2} p={prog(frame, T.crack, 8) * frozen} /> : null}

      {/* correction card */}
      {frame >= T.card ? (
        <div
          style={{
            position: "absolute",
            left: vertical ? width / 2 : sentenceLeft,
            top: vertical ? 860 * u : 560 * u,
            width: (vertical ? 820 : 760) * u,
            transform: `translate(${vertical ? "-50%" : "0"}, ${(1 - card) * 260 * u}px) rotate(${(1 - card) * -6 - 1.5}deg)`,
            opacity: Math.min(1, card * 2) * (1 - wipe),
            background: C.white,
            borderRadius: 34 * u,
            padding: `${30 * u}px ${38 * u}px`,
            boxSizing: "border-box",
            fontFamily: F.body,
            color: C.ink,
            ...sticker(u),
          }}
        >
          <div style={{ fontSize: 30 * u, fontWeight: 800, opacity: 0.55 }}>{copy.youSaid}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 * u, fontSize: 52 * u, fontWeight: 800, marginTop: 6 * u }}>
            <Cross size={50 * u} />
            <span>
              I <span style={{ textDecoration: `line-through ${C.flame} ${6 * u}px` }}>am</span> agree
            </span>
          </div>
          <div style={{ height: 3 * u, background: "rgba(27,22,71,0.12)", margin: `${20 * u}px 0` }} />
          <div style={{ fontSize: 30 * u, fontWeight: 800, opacity: 0.55 }}>{copy.better}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 * u, fontSize: 52 * u, fontWeight: 800, marginTop: 6 * u }}>
            <Tick size={50 * u} />
            <span style={{ background: C.mint, padding: `0 ${12 * u}px`, borderRadius: 12 * u }}>I agree.</span>
          </div>
          <div style={{ fontSize: 26 * u, fontWeight: 600, opacity: 0.55, marginTop: 18 * u }}>{copy.cardMeta}</div>
        </div>
      ) : null}

      <Mivo
        poses={[
          { at: 0, pose: "invite" },
          { at: T.tidy + 6, pose: "thinking" },
          { at: T.drop + 6, pose: "success" },
        ]}
        enterAt={T.mivoIn}
        from={vertical ? "right" : "right"}
        x={vertical ? 790 * u : 1540 * u}
        y={height + 20 * u}
        h={vertical ? 860 * u : 940 * u}
      />

      {/* shatter flash */}
      <AbsoluteFill
        style={{
          background: C.white,
          opacity: interpolate(frame, [T.shatter, T.shatter + 2, T.shatter + 8], [0, 0.85, 0], clamp),
        }}
      />

      {/* sun band wipe into the rhythm section */}
      {wipe > 0 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: Math.hypot(width, height) * 1.2,
            height: Math.hypot(width, height) * 1.2 * wipe,
            background: C.sun,
            transform: "translate(-50%, -50%) rotate(-14deg)",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const Frost: React.FC<{ frozen: number }> = ({ frozen }) => {
  const { width, height, u } = useLayout();
  // ice crystals in the corners
  const flakes = [
    [0.08, 0.1, 1],
    [0.9, 0.14, 0.8],
    [0.12, 0.86, 0.9],
    [0.88, 0.82, 1.1],
    [0.5, 0.06, 0.6],
  ];
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: frozen }}>
      {flakes.map(([fx, fy, s], i) => {
        const r = 70 * u * s;
        const cx = fx * width;
        const cy = fy * height;
        return (
          <g key={i} stroke="#FFFFFF" strokeWidth={7 * u * s} strokeLinecap="round" transform={`rotate(${i * 17} ${cx} ${cy})`}>
            {[0, 60, 120].map((a) => {
              const rad = (a * Math.PI) / 180;
              return <line key={a} x1={cx - Math.cos(rad) * r} y1={cy - Math.sin(rad) * r} x2={cx + Math.cos(rad) * r} y2={cy + Math.sin(rad) * r} />;
            })}
          </g>
        );
      })}
    </svg>
  );
};

const Cracks: React.FC<{ top: number; left: number; w: number; h: number; p: number }> = ({ top, left, w, h, p }) => {
  const { u, vertical } = useLayout();
  const cx = vertical ? w * 0.5 : w * 0.42;
  const path = `M ${cx - 260 * u} ${h * 0.2} L ${cx - 120 * u} ${h * 0.55} L ${cx - 30 * u} ${h * 0.35} L ${cx + 60 * u} ${h * 0.8} L ${cx + 170 * u} ${h * 0.45} L ${cx + 300 * u} ${h * 0.7}`;
  const branch = `M ${cx - 30 * u} ${h * 0.35} L ${cx + 10 * u} ${h * 0.02} M ${cx + 60 * u} ${h * 0.8} L ${cx + 20 * u} ${h * 1.05}`;
  const len = 1400 * u;
  return (
    <svg width={w} height={h * 1.2} style={{ position: "absolute", top: top - h * 0.05, left, overflow: "visible" }}>
      {[path, branch].map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke={C.ink} strokeWidth={11 * u} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
          <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={5 * u} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        </g>
      ))}
    </svg>
  );
};

export const OPENING_FRAMES = T.end;
