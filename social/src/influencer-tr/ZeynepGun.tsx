// Zeynep study-vlog episode template v2 (9:16, 20–30 s). Same room every day,
// different picture every day: rotating opener/closer clips, three ways to show
// the app (phone on the desk, zoom on a detail, tilted card), washi-tape labels
// that sit next to what they talk about, pen marks on the screen, a notebook
// that fills up and a wall tracker that gets one more cross per day.
// One `Episode` object per day; the user's recording goes in public/influencer-tr/.
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, prog } from "../lib/parts";
import { F } from "../lib/theme";
import { Cue, FPS } from "../ad/common";
import { Mark, Marks, Washi } from "./doodles";

// ---------------------------------------------------------------- data
type View = { kind: "card" } | { kind: "phone" } | { kind: "zoom"; x: number; y: number; s: number };
/** One cut from the day's screen recording. Coordinates are recording pixels. */
export type RecPart = {
  from: number;
  to: number;
  rate?: number;
  label: string;
  view?: View;
  labelAt?: [number, number, number?]; // x, y, tilt (screen px)
  marks?: Mark[]; // `at` is frames from the start of the part
  note?: { text: string; at: number; x: number; y: number; rot?: number }; // a second washi label later in the cut
};
export type Episode = {
  day: number;
  level: string;
  time: string;
  rec: { src: string; w: number; h: number; statusBar: number; bg: string };
  parts: RecPart[];
  words: string[];
  prevWords?: string[]; // earlier days, faint on the left page (notebook "a")
  notebook: "a" | "b" | "c" | "day1";
  todo: string[];
  minutes: number;
  opener: string; // clip path: Zeynep's clips are made per outfit/day
  closer: string;
  tracker?: boolean; // wall tracker shot with one more cross
};

const LIB = "influencer-tr/lib/";
export const LIB_CLIPS = {
  window: LIB + "pencere.mp4",
  bed: LIB + "yatak.mp4", // beige hoodie, bun
  tracker: LIB + "cizelge.mp4",
};
const DESK = "influencer-tr/desk-top.jpeg";

/** Where the day's words go on each notebook still (screen px after cover-fit): left, top, width, tilt. */
const NOTEBOOKS: Record<Episode["notebook"], { src: string; write: [number, number, number, number]; prev?: [number, number, number, number] }> = {
  day1: { src: "influencer-tr/notebook.jpeg", write: [395, 715, 620, -9] },
  a: { src: LIB + "defter-a.jpeg", write: [535, 585, 520, -11], prev: [25, 650, 330, -11] },
  b: { src: LIB + "defter-b.jpeg", write: [385, 840, 540, -6] },
  c: { src: LIB + "defter-c.jpeg", write: [470, 600, 500, -8] },
};

// wall tracker: 28 boxes (rows of 6, last row 4), centres in screen px
const TRACK = Array.from({ length: 28 }, (_, i) => ({ x: 419 + 57.5 * (i % 6), y: [810, 888, 965, 1043, 1110][Math.floor(i / 6)] }));

// phone on the desk: screen corners in screen px (TL, TR, BR, BL)
const PHONE_QUAD: [number, number][] = [
  [455.6, 822.7],
  [645.5, 817.1],
  [722.8, 1279.7],
  [518.9, 1299.4],
];

// Day 1, from the user's real 4:45 recording (22:33–22:41). Skipped on purpose:
// the notification shade (~2:33 and the end: e-mail addresses), the mic error
// (~4:03) and the Pro paywall (~4:18). Published in the v1 look.
export const DAY1: Episode = {
  day: 1,
  level: "A1",
  time: "22:33",
  rec: { src: "influencer-tr/gun01-ders.mp4", w: 720, h: 1616, statusBar: 62, bg: "#FAF7F0" },
  parts: [
    { from: 0.6, to: 2.1, label: "bölüm 1 · bristol'a hoş geldin" },
    { from: 3.0, to: 23.0, rate: 8, label: "kelimeler" },
    { from: 84.6, to: 89.6, rate: 2, label: "mivo'nun notu: I am / you are" },
    { from: 173.6, to: 177.3, label: "hikâye: maya & leo" },
    { from: 209.5, to: 220.0, rate: 4, label: "kendim çevirdim" },
    { from: 226.0, to: 230.4, rate: 1.75, label: "sesli tekrar" },
    { from: 249.4, to: 251.9, label: "bölüm 1 tamamlandı!" },
  ],
  words: ["happy = mutlu", "sad = üzgün", "tired = yorgun", "hungry = aç", "thirsty = susamış", "I am tired and thirsty."],
  notebook: "day1",
  todo: ["kelimeler", "dil bilgisi", "hikâye", "sesli tekrar"],
  minutes: 8,
  opener: "influencer-tr/gun01-sit.mp4",
  closer: "influencer-tr/gun01-stretch.mp4",
};

// ---------------------------------------------------------------- layout
const partLen = (r: RecPart) => Math.round(((r.to - r.from) / (r.rate ?? 1)) * FPS);
export const layout = (ep: Episode) => {
  const title = 0;
  const desk = 66;
  const app = desk + 42;
  const appLen = ep.parts.reduce((n, r) => n + partLen(r), 0);
  const note = app + appLen;
  const track = note + 96;
  const end = track + (ep.tracker ? 54 : 0);
  const total = end + 99;
  return { title, desk, app, note, track, end, total };
};
export const episodeFrames = (ep: Episode) => layout(ep).total;
export const ZEYNEP_GUN_FRAMES = layout(DAY1).total;

// ---------------------------------------------------------------- helpers
const INK = "#FFFFFF";

/** Handwritten label (titles, time, minutes). */
const Hand: React.FC<{ children: React.ReactNode; x: number; y: number; at?: number; size?: number; rot?: number; color?: string }> = ({
  children,
  x,
  y,
  at = 0,
  size = 78,
  rot = -4,
  color = INK,
}) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 12, stiffness: 220 } });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${0.6 + 0.4 * sp})`,
        opacity: Math.min(1, sp * 2),
        fontFamily: F.hand,
        fontSize: size,
        lineHeight: 1,
        color,
        whiteSpace: "nowrap",
        textShadow: "0 2px 10px rgba(0,0,0,0.45)",
      }}
    >
      {children}
    </div>
  );
};

const Arrow: React.FC<{ d: string; at: number; color?: string }> = ({ d, at, color = INK }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const p = prog(t, at, 10, Easing.out(Easing.quad));
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible", filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.4))" }}>
      <path d={d} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

const Doodle: React.FC<{ kind: "star" | "heart"; x: number; y: number; at: number; size?: number; color?: string }> = ({ kind, x, y, at, size = 60, color = "#FFD6E0" }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 8, stiffness: 260 } });
  const path =
    kind === "star"
      ? "M30 4 L37 22 L56 23 L41 35 L46 54 L30 43 L14 54 L19 35 L4 23 L23 22 Z"
      : "M30 52 C 6 36 2 20 14 12 C 22 7 28 12 30 18 C 32 12 38 7 46 12 C 58 20 54 36 30 52 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" style={{ position: "absolute", left: x, top: y, transform: `scale(${sp}) rotate(${Math.sin((t - at) / 8) * 6}deg)`, filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
      <path d={path} fill={color} stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
};

const Grade: React.FC = () => {
  const t = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.28) 100%)" }} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={t % 7} />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

/** A still with a slow drift; children move with the picture. */
const Still: React.FC<{ src: string; dur: number; from?: number; to?: number; origin?: string; children?: React.ReactNode }> = ({
  src,
  dur,
  from = 1.04,
  to = 1.12,
  origin = "50% 50%",
  children,
}) => {
  const t = useCurrentFrame();
  const s = interpolate(t, [0, dur], [from, to], { ...clamp, easing: easeInOut });
  const dx = Math.sin(t / 23) * 4;
  const dy = Math.cos(t / 31) * 3;
  return (
    <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, transformOrigin: origin }}>
      <Img src={staticFile(src)} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      {children}
    </AbsoluteFill>
  );
};

/** CSS matrix3d that maps a w×h box onto a quad (TL, TR, BR, BL). */
const quadMatrix = (w: number, h: number, q: [number, number][]) => {
  const src = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = q[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const [a, c2, e, d, e2, f, g, hh] = b.map((v, i) => v / A[i][i]);
  // x' = (a x + c2 y + e)/(g x + hh y + 1), y' = (d x + e2 y + f)/(g x + hh y + 1)
  return `matrix3d(${a},${d},0,${g},${c2},${e2},0,${hh},0,0,1,0,${e},${f},0,1)`;
};

/** The day's recording: whole app screen, status bar cropped, pen marks on top. */
const RecPartView: React.FC<{ ep: Episode; part: RecPart }> = ({ ep, part }) => {
  const { w, h, statusBar, bg, src } = ep.rec;
  const k = 1920 / (h - statusBar);
  const width = w * k;
  const ox = (1080 - width) / 2;
  const oy = -statusBar * k;
  const muted = (part.rate ?? 1) > 1.3; // sped-up parts would sound chipmunked
  return (
    <AbsoluteFill style={{ background: bg }}>
      <OffthreadVideo src={staticFile(src)} startFrom={Math.round(part.from * FPS)} playbackRate={part.rate ?? 1} muted={muted} style={{ position: "absolute", left: ox, top: oy, width, height: h * k }} />
      {part.marks ? <Marks marks={part.marks} k={k} ox={ox} oy={oy} /> : null}
    </AbsoluteFill>
  );
};
const recPoint = (ep: Episode, x: number, y: number) => {
  const k = 1920 / (ep.rec.h - ep.rec.statusBar);
  return [(1080 - ep.rec.w * k) / 2 + x * k, -ep.rec.statusBar * k + y * k];
};

/** One cut, shown one of three ways. */
const PartShot: React.FC<{ ep: Episode; part: RecPart; i: number; dur: number }> = ({ ep, part, i, dur }) => {
  const t = useCurrentFrame();
  const view = part.view ?? { kind: "card" };
  if (view.kind === "phone") {
    // the recording on the phone leaning on the tea glass; the camera pushes in
    const s = interpolate(t, [0, dur], [1.12, 1.5], { ...clamp, easing: easeInOut });
    return (
      <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: "590px 1060px" }}>
        <Img src={staticFile(LIB + "telefon-masa.jpeg")} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "0 0", transform: quadMatrix(1080, 1920, PHONE_QUAD) }}>
          <RecPartView ep={ep} part={part} />
          <AbsoluteFill style={{ background: "linear-gradient(160deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 35%), rgba(40,20,0,0.12)" }} />
        </div>
      </AbsoluteFill>
    );
  }
  if (view.kind === "zoom") {
    const [px, py] = recPoint(ep, view.x, view.y);
    const s = interpolate(t, [0, Math.min(dur, 18)], [1, view.s], { ...clamp, easing: easeInOut });
    return (
      <AbsoluteFill style={{ background: ep.rec.bg }}>
        <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: `${px}px ${py}px` }}>
          <RecPartView ep={ep} part={part} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: "blur(18px) brightness(0.7)", transform: "scale(1.1)" }}>
        <Img src={staticFile(DESK)} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 108, top: 330, width: 864, height: 1536, borderRadius: 44, overflow: "hidden", transform: `rotate(${i % 2 ? 1.2 : -1.5}deg)`, boxShadow: "0 30px 80px rgba(0,0,0,0.55)" }}>
        <div style={{ width: 1080, height: 1920, transform: "scale(0.8)", transformOrigin: "0 0" }}>
          <RecPartView ep={ep} part={part} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const LABEL_SPOTS: [number, number, number][] = [
  [540, 210, -3],
  [330, 260, 4],
  [720, 230, -5],
  [540, 1700, 3],
];

const Todo: React.FC<{ items: string[]; at: number }> = ({ items, at }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const box = spring({ frame: t - at, fps: FPS, config: { damping: 12, stiffness: 200 } });
  return (
    <div style={{ position: "absolute", left: 120, top: 560, transform: `scale(${box}) rotate(-3deg)`, transformOrigin: "0 0" }}>
      {items.map((it, i) => {
        const tick = t >= at + 12 + i * 10;
        const tp = prog(t, at + 12 + i * 10, 8);
        return (
          <div key={it} style={{ display: "flex", alignItems: "center", gap: 22, marginBottom: 18 }}>
            <svg width={62} height={62} viewBox="0 0 62 62" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.45))" }}>
              <rect x={6} y={6} width={50} height={50} rx={10} fill="rgba(255,255,255,0.15)" stroke="#fff" strokeWidth={5} />
              {tick ? <path d="M16 32 L27 43 L47 19" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tp} /> : null}
            </svg>
            <span style={{ fontFamily: F.hand, fontSize: 74, color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,0.5)", textDecoration: tick ? "line-through" : undefined, textDecorationThickness: 4 }}>{it}</span>
          </div>
        );
      })}
    </div>
  );
};

/** Words written onto the page line by line (write-on). */
const PageWords: React.FC<{ words: string[]; at: number; spot: [number, number, number, number]; size?: number; faint?: boolean }> = ({ words, at, spot, size = 64, faint }) => {
  const t = useCurrentFrame();
  const [left, top, width, rot] = spot;
  return (
    <div style={{ position: "absolute", left, top, width, transform: `rotate(${rot}deg)`, transformOrigin: "0 0" }}>
      {words.map((w, i) => {
        const p = faint ? 1 : prog(t, at + i * 13, 14, Easing.inOut(Easing.quad));
        return (
          <div key={w + i} style={{ height: size * 1.5, fontFamily: F.hand, fontSize: size, color: "#1d2a6b", opacity: faint ? 0.42 : 0.88, whiteSpace: "nowrap" }}>
            <span style={{ clipPath: `inset(0 ${100 - p * 100}% 0 0)`, display: "inline-block" }}>{w}</span>
          </div>
        );
      })}
    </div>
  );
};

/** Wall tracker: crosses for earlier days, the new one draws itself. */
const Tracker: React.FC<{ day: number; dur: number }> = ({ day, dur }) => {
  const t = useCurrentFrame();
  return (
    <Still src={LIB + "cizelge.jpeg"} dur={dur} from={1.15} to={1.25} origin="560px 950px">
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {TRACK.slice(0, day).map((b, i) => {
          const last = i === day - 1;
          const p = last ? prog(t, 10, 10, Easing.out(Easing.quad)) : 1;
          const r = 19;
          return (
            <path
              key={i}
              d={`M ${b.x - r} ${b.y - r} L ${b.x + r} ${b.y + r} M ${b.x + r} ${b.y - r} L ${b.x - r} ${b.y + r}`}
              fill="none"
              stroke="#E8456B"
              strokeWidth={6}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - p}
              opacity={0.9}
            />
          );
        })}
      </svg>
    </Still>
  );
};

// ---------------------------------------------------------------- episode
export const ZeynepGun: React.FC<{ ep: Episode }> = ({ ep }) => {
  const S = layout(ep);
  const starts: number[] = [];
  let acc = S.app;
  for (const r of ep.parts) {
    starts.push(acc);
    acc += partLen(r);
  }
  const nb = NOTEBOOKS[ep.notebook];
  const cues: Cue[] = [
    [4, "pop", 0.25],
    [S.desk + 6, "tick", 0.3],
    ...starts.map((st): Cue => [st, "tick", 0.22]),
    [S.note + 8, "scrub", 0.1],
    [S.note + 40, "scrub", 0.08],
    ...(ep.tracker ? ([[S.track + 10, "scrub", 0.14]] as Cue[]) : []),
    ...ep.todo.map((_, i): Cue => [S.end + 16 + i * 10, "tick", 0.32]),
    [S.end + 62, "pop", 0.25],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* 1 · opener */}
      <Sequence from={S.title} durationInFrames={S.desk - S.title}>
        <OffthreadVideo src={staticFile(ep.opener)} volume={0.6} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        <Hand x={540} y={330} at={4} size={108} rot={-3}>
          gün {ep.day} · ingilizce
        </Hand>
        <Doodle kind="star" x={790} y={240} at={12} color="#FFE08A" />
        <Hand x={250} y={450} at={16} size={64} rot={6}>
          ({ep.level})
        </Hand>
      </Sequence>
      {/* 2 · desk from above, timestamp */}
      <Sequence from={S.desk} durationInFrames={S.app - S.desk}>
        <Still src={DESK} dur={S.app - S.desk} origin="40% 35%" />
        <Hand x={700} y={300} at={3} size={96} rot={-6}>
          {ep.time}
        </Hand>
        <Arrow d="M 640 360 C 560 420 470 470 420 560" at={8} />
      </Sequence>
      {/* 3 · the lesson */}
      {ep.parts.map((r, i) => {
        const [lx, ly, lr] = r.labelAt ?? LABEL_SPOTS[i % LABEL_SPOTS.length];
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={partLen(r)}>
            <PartShot ep={ep} part={r} i={i} dur={partLen(r)} />
            <Washi text={r.label} x={lx} y={ly} rot={lr ?? -3} tone={i} at={2} size={r.label.length > 24 ? 56 : 66} />
            {r.note ? <Washi text={r.note.text} x={r.note.x} y={r.note.y} rot={r.note.rot ?? 4} tone={i + 2} at={r.note.at} size={62} /> : null}
            {(r.rate ?? 1) > 2 ? (
              <Hand x={950} y={1820} at={6} size={50} rot={8}>
                {`x${r.rate}`}
              </Hand>
            ) : null}
          </Sequence>
        );
      })}
      {/* 4 · the day's words in the notebook (earlier days faint on the left page) */}
      <Sequence from={S.note} durationInFrames={S.track - S.note}>
        <Still src={nb.src} dur={S.track - S.note} from={1.0} to={1.05}>
          {nb.prev && ep.prevWords?.length ? <PageWords words={ep.prevWords} at={0} spot={nb.prev} size={46} faint /> : null}
          <PageWords words={ep.words} at={4} spot={nb.write} />
        </Still>
        <Washi text="bugünkü kelimeler" x={330} y={330} rot={-5} tone={ep.day} at={2} />
      </Sequence>
      {/* 5 · wall tracker: one more cross */}
      {ep.tracker ? (
        <Sequence from={S.track} durationInFrames={S.end - S.track}>
          <Tracker day={ep.day} dur={S.end - S.track} />
          <Hand x={760} y={560} at={14} size={78} rot={-6}>
            {`${ep.day}/30`}
          </Hand>
        </Sequence>
      ) : null}
      {/* 6 · closer, the list ticks off */}
      <Sequence from={S.end} durationInFrames={S.total - S.end}>
        <OffthreadVideo src={staticFile(ep.closer)} volume={0.6} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        <Todo items={ep.todo} at={4} />
        <Hand x={720} y={1240} at={56} size={96} rot={-7}>
          {ep.minutes} dakika
        </Hand>
        <Doodle kind="heart" x={880} y={1150} at={64} />
      </Sequence>
      <Grade />
      {cues.map(([at, sfx, v], i) => (
        <Sequence key={i} from={at} durationInFrames={60} layout="none">
          <Audio src={staticFile(`audio/sfx/${sfx}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const ZeynepGun01: React.FC = () => <ZeynepGun ep={DAY1} />;
