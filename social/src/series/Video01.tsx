// A Day with Mivo · video 01 · "07:00 · Wake up"
// One world: the bedroom and the bathroom side by side (the user's empty-room
// illustrations); Mivo, props and effects are code-drawn and animated. Every
// spoken moment is keyed to the voice-over (vo.json from audio-src/vo_envelope.py).
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { easeInOut, easeOut, prog } from "../lib/parts";
import { C } from "../lib/theme";
import { Caption, ClockTag, CupIcon, Hook, NextCard, Notification, QuestionCard, VocabTag } from "./kit";
import { Clock, CLOCK, Duvet, Pow, Zzz } from "./rig/RigTest";
import { handPoint, MC, Mivo, MivoPose, reach } from "./rig/Mivo";
import voData from "../../public/series/a-day-with-mivo/video-01/vo/vo.json";

const DIR = "series/a-day-with-mivo/video-01";
type Line = { text: string; frames: number; env: number[]; words: { w: string; f: number }[] };
const VO = voData as Record<string, Line>;

// ---- timeline (frames, 30 fps). Each VO line starts at L[n].
const L: Record<string, number> = { "1": 136, "2": 170, "3": 214, "4": 286, "5": 360, "6": 420, "7": 474 };
const end = (k: string) => L[k] + VO[k].frames;
L["8"] = end("7") + 24; // the question follows "tired" after a short beat
const word = (k: string, i: number) => L[k] + VO[k].words[i].f;

const T = {
  ring: 4,
  annoyed: 18,
  reach: 30,
  slap: 50,
  back: 58,
  wake: 72,
  sit: 86,
  yawn: 104,
  yawnEnd: 130,
  point: word("2", 4) - 4, // "seven"
  hop: word("3", 2) - 6, // "up"
  land: word("3", 2) + 28,
  wash: word("3", 2) + 30,
  close: end("4") + 4, // push in for the teeth
  spit: end("5") + 4,
  tiredCam: end("6") + 2,
  question: end("7") + 6,
  phone: end("8") + 26,
};
export const V01_FRAMES = T.phone + 92;

// ---- world: bedroom at x 0, bathroom at x 1080 (both 1080×1935, top −7.5)
const BED = { x: 400, y: 1575 - 150, s: 0.85 }; // Mivo sitting up in bed
const BATH = { x: 1470, y: 1300, s: 2 }; // Mivo on a step stool at the sink (basin at waist height)
const BASIN = { x: 1600, y: 1212 };
const SPOUT = { x: 1617, y: 1085 };

type Cam = { x: number; y: number; s: number };
const camKeys: [number, Cam][] = [
  [0, { x: 561, y: 1111, s: 1.72 }],
  [T.hop, { x: 561, y: 1111, s: 1.8 }],
  [T.land, { x: 1590, y: 960, s: 1.0 }],
  [T.close, { x: 1590, y: 960, s: 1.03 }],
  [T.close + 20, { x: 1500, y: 745, s: 1.32 }],
  [T.tiredCam, { x: 1500, y: 740, s: 1.36 }],
  [T.tiredCam + 26, { x: 1500, y: 705, s: 1.5 }],
  [T.question, { x: 1500, y: 705, s: 1.5 }],
  [T.question + 18, { x: 1480, y: 820, s: 1.36 }],
  [V01_FRAMES, { x: 1480, y: 820, s: 1.4 }],
];
const camAt = (f: number): Cam => {
  for (let i = 0; i < camKeys.length - 1; i++) {
    const [f0, a] = camKeys[i];
    const [f1, b] = camKeys[i + 1];
    if (f <= f1) {
      const t = easeInOut(Math.min(1, Math.max(0, (f - f0) / Math.max(1, f1 - f0))));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t };
    }
  }
  return camKeys[camKeys.length - 1][1];
};
const toScreen = (c: Cam, x: number, y: number) => ({ x: 540 + (x - c.x) * c.s, y: 960 + (y - c.y) * c.s });

/** Loudness of the voice at frame f (0 when silent). */
const talk = (f: number) => {
  for (const k of Object.keys(L)) {
    const i = f - L[k];
    if (i >= 0 && i < VO[k].frames) return VO[k].env[i];
  }
  return 0;
};

const Toothbrush: React.FC = () => (
  <g transform="rotate(-8)">
    <rect x={-10} y={-11} width={150} height={22} rx={11} fill={MC.streak} stroke={MC.ink} strokeWidth={5} />
    <rect x={128} y={-24} width={44} height={20} rx={5} fill={MC.white} stroke={MC.ink} strokeWidth={5} />
  </g>
);

const Phone: React.FC<{ buzz: boolean }> = ({ buzz }) => {
  const f = useCurrentFrame();
  const dx = buzz ? Math.sin(f * 5) * 5 : 0;
  return (
    <g transform={`translate(${dx} 40)`}>
      <rect x={-46} y={-80} width={92} height={160} rx={16} fill={MC.ink} />
      <rect x={-38} y={-70} width={76} height={136} rx={10} fill={buzz ? "#FFE8A3" : "#C9D7F2"} />
      {buzz
        ? [-1, 1].map((s) => (
            <path key={s} d={`M ${s * 60} -30 q ${s * 14} 30 0 60`} fill="none" stroke={MC.ink} strokeWidth={6} strokeLinecap="round" opacity={Math.floor(f / 3) % 2 ? 1 : 0.4} />
          ))
        : null}
    </g>
  );
};

/** Little wooden step stool so Mivo reaches the sink. */
const StepStool: React.FC<{ x: number; top: number }> = ({ x, top }) => (
  <g>
    <path d={`M ${x - 150} ${top} h 300 v 34 h -300 z`} fill="#D9A066" stroke={MC.ink} strokeWidth={7} strokeLinejoin="round" />
    <path d={`M ${x - 128} ${top + 34} l -14 300 M ${x + 128} ${top + 34} l 14 300`} stroke={MC.ink} strokeWidth={30} strokeLinecap="round" />
    <path d={`M ${x - 128} ${top + 34} l -14 300 M ${x + 128} ${top + 34} l 14 300`} stroke="#C48A52" strokeWidth={18} strokeLinecap="round" />
    <path d={`M ${x - 134} ${top + 150} h 268`} stroke={MC.ink} strokeWidth={22} strokeLinecap="round" />
    <path d={`M ${x - 134} ${top + 150} h 268`} stroke="#C48A52" strokeWidth={10} strokeLinecap="round" />
  </g>
);

export const Video01: React.FC = () => {
  const f = useCurrentFrame();
  const fps = 30;
  const cam = camAt(f);
  const v = talk(f);
  const speaking = v > 0.14;
  const blink = f % 96 >= 90 ? 1 : 0;

  // ---------- Mivo position: in bed → leap → at the sink
  const sit = spring({ frame: f - T.sit, fps, config: { damping: 9, stiffness: 140 } });
  const crouch = interpolate(f, [T.hop - 8, T.hop, T.hop + 2], [0, 30, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const leap = prog(f, T.hop, T.land - T.hop, Easing.bezier(0.3, 0, 0.4, 1));
  const landSp = spring({ frame: f - T.land, fps, config: { damping: 8, stiffness: 200 } });
  const inBed = f < T.hop;
  let mx: number;
  let my: number;
  let ms: number;
  if (inBed) {
    mx = BED.x;
    my = 1575 - 150 * sit + crouch;
    ms = BED.s;
  } else {
    mx = BED.x + (BATH.x - BED.x) * leap;
    my = BED.y + (BATH.y - BED.y) * leap - Math.sin(leap * Math.PI) * 220;
    ms = BED.s + (BATH.s - BED.s) * leap;
  }
  const squash = f >= T.land ? 1 - Math.exp(-(f - T.land) / 5) * Math.cos((f - T.land) / 2) * 0.12 : 1;

  // ---------- pose
  const local = (wx: number, wy: number) => ({ x: (wx - mx) / ms, y: (wy - my) / ms });
  let pose: MivoPose = { breathe: Math.sin(f / 12), blink };

  if (f < T.wake) {
    // asleep → alarm → rubber-arm slap
    const reachP = prog(f, T.reach, T.slap - T.reach, Easing.bezier(0.3, 0, 0.2, 1));
    const out = reachP * (1 - prog(f, T.back, 14, easeInOut));
    const grumpy = f >= T.annoyed && f < T.back + 10;
    pose = {
      ...pose,
      eyes: grumpy ? "squeeze" : "closed",
      mouth: grumpy ? "flat" : "sleep",
      brows: grumpy ? -1 : 0,
      headTilt: 62,
      headDy: -34,
      armR: { shoulder: interpolate(out, [0, 1], [100, 113]), elbow: 0, stretch: interpolate(out, [0, 1], [0.25, 2.1]) },
      armL: { shoulder: 0, elbow: 0, stretch: 0.25 },
    };
  } else if (inBed) {
    const yawnP = prog(f, T.yawn, 12) * (1 - prog(f, T.yawnEnd - 6, 10));
    const pointP = prog(f, T.point, 8, easeOut) * (1 - prog(f, T.point + 26, 8));
    const clock = local(CLOCK.x - 70, CLOCK.y);
    const pointArm = reach(1, clock.x, clock.y, -1);
    pose = {
      ...pose,
      eyes: yawnP > 0.2 ? "closed" : "open",
      brows: f < T.sit ? 1 : yawnP > 0.2 ? -0.4 : 0.2,
      mouth: yawnP > 0.05 ? "yawn" : speaking ? "open" : f > T.yawnEnd ? "smile" : "o",
      mouthOpen: yawnP > 0.05 ? yawnP : speaking ? 0.25 + v * 0.75 : 0.4,
      headTilt: interpolate(sit, [0, 1], [62, 0]) - 4 * yawnP + (speaking ? Math.sin(f / 3) * 2 : 0),
      headDy: interpolate(sit, [0, 1], [-34, 0]),
      look: f < T.sit ? [8, -2] : pointP > 0.3 ? [10, 0] : [0, 0],
      armL: { shoulder: 10 + 135 * yawnP, elbow: 10 - 35 * yawnP },
      armR:
        pointP > 0
          ? {
              shoulder: 10 + yawnP * 135 + (pointArm.shoulder - 10) * pointP,
              elbow: 10 + (pointArm.elbow - 10) * pointP,
              stretch: 1 + ((pointArm.stretch ?? 1) - 1) * pointP,
            }
          : { shoulder: 10 + 135 * yawnP, elbow: 10 - 35 * yawnP },
    };
  } else if (f < T.land) {
    // mid-air
    pose = { ...pose, showLegs: true, mouth: "grin", eyes: "happy", armL: { shoulder: 150, elbow: -20 }, armR: { shoulder: 150, elbow: -20 } };
  } else if (f < T.close) {
    // washing hands at the sink
    const r = prog(f, T.land + 2, 10, easeOut);
    const scrub = Math.sin(f / 2.2) * 14;
    const hl = local(BASIN.x - 40 + scrub, BASIN.y);
    const hr = local(BASIN.x + 20 - scrub, BASIN.y + 4);
    const al = reach(-1, hl.x, hl.y, 1);
    const ar = reach(1, hr.x, hr.y, -1);
    pose = {
      ...pose,
      showLegs: true,
      mouth: speaking ? "open" : "smile",
      mouthOpen: 0.25 + v * 0.75,
      look: speaking ? [0, 0] : [8, 6],
      headTilt: speaking ? Math.sin(f / 3) * 2 : 4,
      armL: { shoulder: 12 + (al.shoulder - 12) * r, elbow: 8 + (al.elbow - 8) * r, stretch: 1 + ((al.stretch ?? 1) - 1) * r },
      armR: { shoulder: 12 + (ar.shoulder - 12) * r, elbow: 8 + (ar.elbow - 8) * r, stretch: 1 + ((ar.stretch ?? 1) - 1) * r },
    };
  } else if (f < T.tiredCam) {
    // brushing: foam joke, spit, proper sentence
    const brushing = f < T.spit;
    const lift = prog(f, T.close, 10, easeOut);
    const strokeX = brushing ? Math.sin(f * 1.3) * 16 : 0;
    const hb = { x: -112 + strokeX, y: -246 };
    const ab = reach(-1, hb.x, hb.y, -1);
    const rest = { shoulder: 12, elbow: 8 };
    const showBrush = f < T.spit + 4;
    pose = {
      ...pose,
      showLegs: true,
      eyes: brushing ? "open" : f >= word("6", 1) ? "happy" : "open",
      look: [0, 0],
      brows: brushing ? 0.6 : 0.3,
      mouth: brushing ? "o" : f >= word("6", 1) ? "grin" : "o",
      mouthOpen: brushing ? 0.3 + v * 0.5 : 0.8,
      headTilt: brushing ? Math.sin(f * 1.3) * 2 : f >= T.spit && f < T.spit + 8 ? 10 : 0,
      armL: showBrush
        ? { shoulder: rest.shoulder + (ab.shoulder - rest.shoulder) * lift, elbow: rest.elbow + (ab.elbow - rest.elbow) * lift, stretch: ab.stretch }
        : rest,
      holdL: showBrush ? <Toothbrush /> : undefined,
      armR: { shoulder: 14, elbow: 10 },
    };
  } else if (f < T.question) {
    // tired in the mirror, rubbing an eye
    const rub = prog(f, T.tiredCam + 6, 10, easeOut) * (1 - prog(f, word("7", 2) - 8, 8));
    const eye = { x: 40 + Math.sin(f / 2) * 8, y: -300 };
    const ae = reach(1, eye.x, eye.y, -1);
    pose = {
      ...pose,
      showLegs: true,
      eyes: "tired",
      brows: -0.5,
      mouth: speaking ? "open" : "flat",
      mouthOpen: 0.2 + v * 0.6,
      headTilt: 6 + (speaking ? Math.sin(f / 4) * 2 : 0),
      armR: { shoulder: 12 + (ae.shoulder - 12) * rub, elbow: 8 + (ae.elbow - 8) * rub, stretch: 1 },
      armL: { shoulder: 10, elbow: 6 },
    };
  } else {
    // question to the viewer, then the phone buzzes
    const ph = prog(f, T.phone - 6, 10, easeOut);
    const buzz = f >= T.phone && f < T.phone + 40;
    const surprised = f >= T.phone + 4;
    const pointDown = prog(f, word("8", 0) - 2, 8, easeOut) * (1 - ph);
    pose = {
      ...pose,
      showLegs: true,
      eyes: "open",
      brows: surprised ? 1 : speaking ? 0.5 : 0.2,
      look: surprised ? [-6, 8] : [0, 0],
      mouth: surprised ? "o" : speaking ? "open" : "smile",
      mouthOpen: surprised ? 0.8 : 0.25 + v * 0.75,
      headTilt: speaking ? Math.sin(f / 3) * 3 : surprised ? -6 : 0,
      armR: { shoulder: 12 + 28 * pointDown, elbow: 8 - 8 * pointDown },
      armL: ph > 0 ? (() => { const a = reach(-1, 10, -60, 1); return { shoulder: 10 + (a.shoulder - 10) * ph, elbow: 6 + (a.elbow - 6) * ph, stretch: 1 }; })() : { shoulder: 10, elbow: 6 },
      holdL: ph > 0.4 ? <Phone buzz={buzz} /> : undefined,
    };
  }

  // ---------- world-space effects
  const hands = (() => {
    const pl = handPoint(-1, pose.armL ?? { shoulder: 12, elbow: 8 });
    const pr = handPoint(1, pose.armR ?? { shoulder: 12, elbow: 8 });
    return { l: { x: mx + pl.x * ms, y: my + pl.y * ms }, r: { x: mx + pr.x * ms, y: my + pr.y * ms } };
  })();
  const mouthW = { x: mx, y: my - 262 * ms };
  const creamP = prog(f, T.question - 4, 14, easeInOut);

  const tagAt = (wx: number, wy: number) => {
    const p = toScreen(cam, wx, wy);
    return { x: p.x / 1080, y: p.y / ((1080 * 1376) / 768) };
  };
  const clockTag = tagAt(CLOCK.x, CLOCK.y);
  const yawnTag = tagAt(mx, my - 262 * ms);
  const washTag = tagAt(BASIN.x, BASIN.y + 20);
  const teethTag = tagAt(mouthW.x, mouthW.y);
  const tiredTag = tagAt(mx + 34 * ms, my - 314 * ms);

  return (
    <AbsoluteFill style={{ backgroundColor: C.cream, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 2160,
          height: 1935,
          transformOrigin: "0 0",
          transform: `translate(${540 - cam.x * cam.s}px, ${960 - cam.y * cam.s}px) scale(${cam.s})`,
        }}
      >
        <Img src={staticFile(`${DIR}/bedroom.webp`)} style={{ position: "absolute", left: 0, top: -7.5, width: 1080, height: 1935 }} />
        <Img src={staticFile(`${DIR}/bathroom.webp`)} style={{ position: "absolute", left: 1080, top: -7.5, width: 1080, height: 1935 }} />
        <svg width={2160} height={1935} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* water from the tap while washing */}
          {f >= T.land + 4 && f < T.close + 6 ? (
            <g opacity={1 - prog(f, T.close, 6)}>
              <path d={`M ${SPOUT.x} ${SPOUT.y} L ${SPOUT.x} ${BASIN.y}`} stroke="#9FD6F2" strokeWidth={16} strokeLinecap="round" />
              <path d={`M ${SPOUT.x - 3} ${SPOUT.y + 20 + ((f * 9) % 60)} v 22`} stroke={MC.white} strokeWidth={5} strokeLinecap="round" />
            </g>
          ) : null}
          <StepStool x={BATH.x} top={BATH.y + 196 * BATH.s} />
          {creamP > 0 ? <rect x={0} y={-10} width={2160} height={1960} fill={C.cream} opacity={creamP} /> : null}
          <Clock ringing={f >= T.ring && f < T.slap} slap={f >= T.slap ? f - T.slap : -1} />
          <g transform={`translate(${mx} ${my}) scale(${2 - squash} ${squash}) translate(${-mx} ${-my})`}>
            <Mivo pose={pose} x={mx} y={my} scale={ms} />
          </g>
          {inBed || leap < 0.25 ? <Duvet /> : null}
          {f < T.annoyed ? <Zzz f={f} /> : null}
          {f >= T.slap && f < T.slap + 14 ? <Pow f={f - T.slap} /> : null}
          {/* soap bubbles on the hands */}
          {f >= T.land + 8 && f < T.close + 4
            ? Array.from({ length: 12 }).map((_, i) => {
                const life = 26 + (i % 4) * 6;
                const t = ((f + i * 7) % life) / life;
                const base = i % 2 ? hands.l : hands.r;
                const r = 10 + (i % 3) * 7;
                return (
                  <circle
                    key={i}
                    cx={base.x + Math.sin(i * 2.1 + t * 4) * 34}
                    cy={base.y - t * 120}
                    r={r}
                    fill="rgba(255,255,255,0.85)"
                    stroke={MC.ink}
                    strokeWidth={4}
                    opacity={Math.sin(t * Math.PI)}
                  />
                );
              })
            : null}
          {/* toothpaste foam around the mouth, then the spit burst */}
          {f >= T.close + 8 && f < T.spit + 2
            ? [
                [-30, 6, 18],
                [-6, 14, 22],
                [22, 8, 18],
                [40, -2, 13],
                [-44, -4, 12],
                [8, 26, 14],
              ].map(([dx, dy, r], i) => (
                <circle
                  key={i}
                  cx={mouthW.x + dx * ms * 0.6}
                  cy={mouthW.y + dy * ms * 0.6}
                  r={r * ms * 0.55 * (1 + Math.sin(f / 3 + i) * 0.12) * prog(f, T.close + 8 + i * 2, 6)}
                  fill={MC.white}
                  stroke={MC.ink}
                  strokeWidth={4}
                />
              ))
            : null}
          {f >= T.spit && f < T.spit + 22
            ? Array.from({ length: 14 }).map((_, i) => {
                const t = (f - T.spit) / 22;
                const a = -Math.PI / 2 + (i / 13 - 0.5) * 2.4;
                const d = easeOut(t) * (120 + (i % 4) * 40);
                return (
                  <circle
                    key={i}
                    cx={mouthW.x + Math.cos(a) * d}
                    cy={mouthW.y + Math.sin(a) * d * 0.6 + t * t * 160}
                    r={(16 + (i % 3) * 6) * (1 - t * 0.5)}
                    fill={MC.white}
                    stroke={MC.ink}
                    strokeWidth={4}
                    opacity={1 - t}
                  />
                );
              })
            : null}
          {/* sparkle on the clean teeth */}
          {f >= word("6", 3) && f < word("6", 3) + 18 ? (
            <g transform={`translate(${mouthW.x + 50 * ms} ${mouthW.y - 6 * ms}) scale(${Math.sin(((f - word("6", 3)) / 18) * Math.PI) * 1.4})`}>
              <path d="M 0 -30 Q 4 -4 30 0 Q 4 4 0 30 Q -4 4 -30 0 Q -4 -4 0 -30 Z" fill={C.sun} stroke={MC.ink} strokeWidth={4} />
            </g>
          ) : null}
        </svg>
      </div>

      {/* labels follow the camera */}
      <VocabTag x={clockTag.x} y={clockTag.y} at={T.ring + 14} until={T.slap - 4} text="alarm clock" dx={-120} dy={-260} color="sky" />
      <VocabTag x={yawnTag.x} y={yawnTag.y} at={T.yawn + 4} until={T.yawnEnd + 2} text="yawn" dx={230} dy={-230} color="bubble" />
      <VocabTag x={washTag.x} y={washTag.y} at={word("4", 1)} until={end("4") + 10} text="wash my hands" dx={120} dy={-330} color="sky" />
      <VocabTag x={teethTag.x} y={teethTag.y} at={word("6", 1)} until={end("6") + 6} text="brush my teeth" dx={200} dy={-330} color="mint" />
      <VocabTag x={tiredTag.x} y={tiredTag.y} at={word("7", 2)} until={T.question - 2} text="tired" dx={230} dy={-200} color="lilac" />

      <ClockTag time="07:00" label="Wake up" />
      <Hook lines={["What do you say", "first in the morning?"]} at={4} until={T.sit - 4} mark="morning" />
      {(["1", "2", "3", "4", "5", "6", "7"] as const).map((k) => (
        <Caption
          key={k}
          text={VO[k].text}
          at={L[k]}
          until={Math.min(end(k) + 16, (L[String(Number(k) + 1)] ?? 9999) - 2)}
          starts={VO[k].words.map((w) => w.f)}
          wobbly={k === "5"}
          y={1490}
        />
      ))}
      <QuestionCard question={"What time do\nyou wake up?"} prompt="Write in English!" at={L["8"] - 2} promptAt={word("8", 6) - 2} until={T.phone - 4} />
      <Notification from="Rosa" text="Breakfast?" at={T.phone + 8} icon={<CupIcon />} />
      <NextCard text="Next · 08:00 Breakfast" at={T.phone + 40} />

      {Object.keys(L).map((k) => (
        <Sequence key={`vo${k}`} from={L[k]} durationInFrames={VO[k].frames + 4} layout="none">
          <Audio src={staticFile(`${DIR}/vo/${k}.wav`)} volume={1} />
        </Sequence>
      ))}
      <Sequence from={T.ring} durationInFrames={T.slap - T.ring} layout="none">
        <Audio src={staticFile("audio/sfx/alarm.wav")} volume={0.45} loop />
      </Sequence>
      {(
        [
          [T.reach, "slide_up", 0.3],
          [T.slap, "clack2", 0.7],
          [T.slap, "pop_low", 0.5],
          [T.wake, "pop", 0.3],
          [T.sit, "duvet", 0.45],
          [T.yawn, "slide_down", 0.3],
          [T.point, "pop_high", 0.25],
          [T.hop - 4, "duvet", 0.4],
          [T.hop, "slide_up", 0.35],
          [T.hop + 2, "whoosh", 0.35],
          [T.land, "land", 0.5],
          [T.land + 4, "water", 0.3],
          [T.land + 40, "water", 0.25],
          [T.land + 10, "bubbles", 0.3],
          [T.close, "whoosh_short", 0.3],
          [T.close + 6, "scrub", 0.45],
          [T.close + 50, "scrub", 0.4],
          [T.spit, "spit", 0.55],
          [word("6", 3), "ding", 0.35],
          [T.tiredCam + 6, "squeak", 0.3],
          [T.question - 4, "whoosh_short", 0.3],
          [L["8"] - 2, "pop", 0.35],
          [T.phone, "vibrate", 0.5],
          [T.phone + 8, "notify", 0.45],
          [T.phone + 40, "whoosh", 0.35],
        ] as [number, string, number][]
      ).map(([at, s, vol], i) => (
        <Sequence key={i} from={at} durationInFrames={70} layout="none">
          <Audio src={staticFile(`audio/sfx/${s}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
