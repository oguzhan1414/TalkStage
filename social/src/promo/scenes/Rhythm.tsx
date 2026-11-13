import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { Copy } from "../../lib/copy";
import { Mivo, Phone, clamp, prog, wobble } from "../../lib/parts";
import { C, F, useLayout } from "../../lib/theme";

// Four beats, one verb each. The phone, the progress pills and the wordmark
// never move (the persistent-frame trick); colour, word and screen change on
// the beat, with 3-frame screen flashes just before each cut.
export const BEAT = 90;
const BEATS = 4;
export const RHYTHM_FRAMES = BEAT * BEATS;

const GROUNDS = [C.sun, C.mint, C.bubble, C.sky];
const POSES = ["listening", "speaking", "guide", "success"];

export const Rhythm: React.FC<{ copy: Copy }> = ({ copy }) => {
  const frame = useCurrentFrame();
  const { u, vertical, width, height, fps } = useLayout();
  const beat = Math.min(BEATS - 1, Math.floor(frame / BEAT));
  const local = frame - beat * BEAT;

  // camera punch on every beat
  const punch = spring({ frame: local, fps, config: { damping: 12, stiffness: 200 } });
  const cam = 1.05 - 0.05 * punch + local * 0.00025;

  const screens = copy.beats.flatMap((b, i) => {
    const start = i * BEAT;
    const list = [{ at: start, src: b.screen }];
    if (i < BEATS - 1) {
      list.push({ at: start + BEAT - 7, src: copy.flashes[(i * 2) % copy.flashes.length] });
      list.push({ at: start + BEAT - 4, src: copy.flashes[(i * 2 + 1) % copy.flashes.length] });
    }
    return list;
  });

  const phoneW = vertical ? 540 * u : 430 * u;
  const phoneX = vertical ? width / 2 : 1300 * u;
  const phoneY = vertical ? 1190 * u : height / 2 + 20 * u;

  // the phone rises in on the first beat, then stays
  const rise = spring({ frame, fps, config: { damping: 15, stiffness: 120 } });
  // and drops out at the end
  const drop = prog(frame, RHYTHM_FRAMES - 10, 10);

  return (
    <AbsoluteFill style={{ backgroundColor: GROUNDS[beat], overflow: "hidden" }}>
      <Pattern beat={beat} />
      <AbsoluteFill style={{ transform: `scale(${cam})` }}>
        <Word copy={copy} beat={beat} local={local} />
        <Phone
          screens={screens}
          x={phoneX}
          y={phoneY + (1 - rise) * height * 0.8 + drop * height}
          w={phoneW}
          rotate={(vertical ? 3 : 4) * (beat % 2 === 0 ? 1 : -1) * 0.6 + wobble(frame, beat * BEAT, 2.5)}
        />
        <Mivo
          key={beat}
          poses={[{ at: beat * BEAT, pose: POSES[beat] }]}
          enterAt={beat * BEAT + 4}
          from={beat % 2 === 0 ? "right" : "left"}
          x={vertical ? (beat % 2 === 0 ? 900 : 180) * u : 1680 * u}
          y={height + 30 * u - drop * height}
          h={vertical ? 640 * u : 760 * u}
          flip={vertical && beat % 2 === 1}
        />
      </AbsoluteFill>
      <Chrome beat={beat} local={local} />
    </AbsoluteFill>
  );
};

const Word: React.FC<{ copy: Copy; beat: number; local: number }> = ({ copy, beat, local }) => {
  const { u, vertical, width, fps } = useLayout();
  const b = copy.beats[beat];
  const letters = [...b.word];
  const size = (vertical ? 190 : 210) * u;
  const note = prog(local, 16, 10);

  const box: React.CSSProperties = vertical
    ? { position: "absolute", top: 210 * u, left: 0, width, textAlign: "center" }
    : { position: "absolute", top: 330 * u, left: 130 * u, width: 900 * u, textAlign: "left" };

  return (
    <div style={box}>
      {beat === 0 ? <Rings local={local} /> : null}
      <div
        lang="tr"
        style={{
          fontFamily: F.poster,
          fontSize: size,
          lineHeight: 0.95,
          color: C.ink,
          whiteSpace: "nowrap",
          position: "relative",
          display: "inline-block",
          transform: beat === 3 ? `translateX(${(45 - local) * 0.18}%)` : undefined,
        }}
      >
        {beat === 3 ? <Echo text={b.word} local={local} /> : null}
        {letters.map((ch, i) => {
          const s = spring({ frame: local - i * 2, fps, config: { damping: 10, stiffness: 230 } });
          let ty = (1 - s) * 120 * u;
          let sy = 1;
          let sx = 1;
          let rot = 0;
          let shown = ch;
          let color: string = C.ink;
          if (beat === 0) {
            // listen: letters breathe like a level meter
            const m = Math.max(0, Math.sin(local / 3.2 - i * 0.9));
            sy = 1 + m * 0.16;
            sx = 1 - m * 0.05;
          }
          if (beat === 1) {
            // speak: letters jump in turn, like syllables
            const k = (local - 18 - i * 3) % 24;
            if (local > 18 && k >= 0 && k < 10) ty -= Math.sin((k / 10) * Math.PI) * 38 * u;
          }
          if (beat === 2 && b.swap) {
            // fix: two letters are swapped, then flip into place
            const [a, z] = b.swap;
            const flip = prog(local, 30, 10);
            if (i === a || i === z) {
              const wrong = i === a ? letters[z] : letters[a];
              shown = flip < 0.5 ? wrong : ch;
              sy = Math.abs(Math.cos(flip * Math.PI));
              color = flip > 0 ? C.ink : C.flame;
              if (flip >= 1) color = C.ink;
            }
          }
          rot = beat === 1 ? Math.sin(local / 5 + i) * 2 : 0;
          return (
            <span
              key={`${beat}-${i}`}
              style={{
                display: "inline-block",
                transform: `translateY(${ty}px) scale(${sx}, ${sy * Math.min(1, s * 1.2)}) rotate(${rot}deg)`,
                transformOrigin: "50% 90%",
                opacity: Math.min(1, s * 2),
                color,
              }}
            >
              {shown}
            </span>
          );
        })}
        {beat === 2 && b.swap ? <Squiggle local={local} /> : null}
      </div>
      <div
        style={{
          fontFamily: F.hand,
          fontSize: (vertical ? 70 : 72) * u,
          color: C.ink,
          marginTop: 10 * u,
          opacity: note,
          transform: `translateY(${(1 - note) * 18 * u}px) rotate(-2deg)`,
        }}
      >
        {b.note}
      </div>
    </div>
  );
};

/** listen: rings pulse out from the word */
const Rings: React.FC<{ local: number }> = ({ local }) => {
  const { u, vertical } = useLayout();
  return (
    <div style={{ position: "absolute", left: vertical ? "50%" : 260 * u, top: 110 * u, width: 0, height: 0 }}>
      {[0, 1, 2].map((r) => {
        const t = ((local + r * 14) % 42) / 42;
        return (
          <div
            key={r}
            style={{
              position: "absolute",
              width: 900 * u * t,
              height: 900 * u * t,
              left: (-900 * u * t) / 2,
              top: (-900 * u * t) / 2,
              borderRadius: 999,
              border: `${6 * u}px solid ${C.ink}`,
              opacity: (1 - t) * 0.18,
            }}
          />
        );
      })}
    </div>
  );
};

/** again: outlined copies of the word scroll past, like a loop */
const Echo: React.FC<{ text: string; local: number }> = ({ text, local }) => {
  // outlined copies on the word's own line; the parent slides the whole strip
  return (
    <>
      {[-3, -2, -1, 1, 2, 3].map((k) => (
        <div
          key={k}
          style={{
            position: "absolute",
            top: 0,
            left: `${k * 112}%`,
            color: "transparent",
            WebkitTextStroke: `0.025em rgba(27,22,71,${0.4 / Math.min(2, Math.abs(k))})`,
            opacity: prog(local, 4 + Math.abs(k) * 3, 8),
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </div>
      ))}
    </>
  );
};

/** fix: a red squiggle under the swapped letters before they flip */
const Squiggle: React.FC<{ local: number }> = ({ local }) => {
  const draw = prog(local, 12, 10);
  const gone = prog(local, 38, 6);
  const len = 900;
  return (
    <svg viewBox="0 0 300 30" preserveAspectRatio="none" style={{ position: "absolute", left: "5%", right: "5%", bottom: "-0.12em", width: "90%", height: "0.16em", opacity: 1 - gone, overflow: "visible" }}>
      <path
        d="M0 15 Q 12.5 0 25 15 T 50 15 T 75 15 T 100 15 T 125 15 T 150 15 T 175 15 T 200 15 T 225 15 T 250 15 T 275 15 T 300 15"
        fill="none"
        stroke={C.flame}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - draw)}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

/** Persistent chrome: wordmark top-left, four progress pills at the bottom. */
const Chrome: React.FC<{ beat: number; local: number }> = ({ beat, local }) => {
  const { u, vertical, width, height } = useLayout();
  const pillW = (vertical ? 150 : 120) * u;
  const gap = 16 * u;
  const total = pillW * BEATS + gap * (BEATS - 1);
  return (
    <>
      <Img
        src={staticFile("brand/wordmark.png")}
        style={{ position: "absolute", top: (vertical ? 90 : 60) * u, left: (vertical ? width / 2 - 120 * u : 120 * u), width: 240 * u }}
      />
      <div style={{ position: "absolute", left: vertical ? (width - total) / 2 : 130 * u, top: height - (vertical ? 88 : 90) * u, display: "flex", gap }}>
        {Array.from({ length: BEATS }).map((_, i) => {
          const fill = i < beat ? 1 : i === beat ? interpolate(local, [0, BEAT], [0, 1], clamp) : 0;
          return (
            <div key={i} style={{ width: pillW, height: 20 * u, borderRadius: 999, border: `${4 * u}px solid ${C.ink}`, background: C.white, overflow: "hidden" }}>
              <div style={{ width: `${fill * 100}%`, height: "100%", background: C.ink }} />
            </div>
          );
        })}
      </div>
    </>
  );
};

/** faint sticker confetti that changes with the ground */
const Pattern: React.FC<{ beat: number }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const { width, height, u } = useLayout();
  const shapes = Array.from({ length: 9 }).map((_, i) => {
    const seed = (i * 97 + beat * 31) % 100;
    return {
      x: ((seed * 37) % 100) / 100,
      y: ((seed * 53 + i * 11) % 100) / 100,
      r: (seed % 4) * 25 + i * 9,
      s: 30 + (seed % 5) * 14,
    };
  });
  return (
    <AbsoluteFill>
      {shapes.map((s, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: s.x * width,
            top: s.y * height,
            width: s.s * u,
            height: s.s * u * 0.45,
            borderRadius: 999,
            background: C.ink,
            opacity: 0.08,
            transform: `rotate(${s.r + frame * 0.6}deg)`,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};
