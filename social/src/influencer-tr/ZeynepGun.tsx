// Zeynep study-vlog episode template (9:16, 20 s). Style taken from cosy
// "study vlog" shorts: short 1.5–4 s shots, little or no face, handwritten
// lowercase labels with doodle arrows, a timestamp, the day's words in the
// notebook and a to-do list that ticks off at the end. Each episode is one
// EPISODE object; the user's real recordings go in public/influencer-tr/.
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, prog } from "../lib/parts";
import { F } from "../lib/theme";
import { Cue, FPS } from "../ad/common";

/** One cut from the day's screen recording, with its handwritten label. */
type RecPart = { from: number; to: number; rate?: number; label: string; labelColor?: string };
export type Episode = {
  day: number;
  level: string;
  time: string; // timestamp on the desk shot
  rec: { src: string; w: number; h: number; statusBar: number; bg: string };
  parts: RecPart[];
  words: string[]; // written in the notebook
  todo: string[];
  minutes: number;
  clips: { sit: string; smile?: string; stretch: string; desk: string; notebook: string }; // smile: optional AI close-up (dropped on day 1: looked fake)
};

// Day 1, from the user's real 4:45 recording (22:33-22:41). Skipped on purpose:
// the notification shade (~2:33 and the end: shows e-mail addresses), the
// "Sesin bana hiç ulaşmadı" mic error (~4:03) and the Pro paywall (~4:18).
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
    { from: 209.5, to: 220.0, rate: 4, label: "kendim çevirdim", labelColor: "#FF8FB1" },
    { from: 226.0, to: 230.4, rate: 1.75, label: "sesli tekrar" },
    { from: 249.4, to: 251.9, label: "bölüm 1 tamamlandı!", labelColor: "#FFE08A" },
  ],
  words: ["happy = mutlu", "sad = üzgün", "tired = yorgun", "hungry = aç", "thirsty = susamış", "I am tired and thirsty."],
  todo: ["kelimeler", "dil bilgisi", "hikâye", "sesli tekrar"],
  minutes: 8,
  clips: {
    sit: "influencer-tr/gun01-sit.mp4",
    stretch: "influencer-tr/gun01-stretch.mp4",
    desk: "influencer-tr/desk-top.jpeg",
    notebook: "influencer-tr/notebook.jpeg",
  },
};

const partLen = (r: RecPart) => Math.round(((r.to - r.from) / (r.rate ?? 1)) * FPS);
/** Frame layout of an episode (lengths in frames). */
export const layout = (ep: Episode) => {
  const title = 0;
  const desk = 69;
  const app = desk + 45;
  const appLen = ep.parts.reduce((n, r) => n + partLen(r), 0);
  const smile = app + appLen;
  const note = smile + (ep.clips.smile ? 45 : 0);
  const end = note + 100;
  const total = end + 105;
  return { title, desk, app, smile, note, end, total };
};
export const ZEYNEP_GUN_FRAMES = layout(DAY1).total;

const INK = "#FFFFFF";

/** Handwritten label: white Caveat with a soft shadow, pops in, slight tilt. */
const Hand: React.FC<{ children: React.ReactNode; x: number; y: number; at?: number; size?: number; rot?: number; color?: string; shadow?: boolean; outline?: boolean }> = ({
  children,
  x,
  y,
  at = 0,
  size = 78,
  rot = -4,
  color = INK,
  shadow = true,
  outline = false,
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
        textShadow: shadow ? "0 2px 10px rgba(0,0,0,0.45)" : undefined,
        WebkitTextStroke: outline ? "2px #2a1d14" : undefined,
        paintOrder: "stroke fill",
      }}
    >
      {children}
    </div>
  );
};

/** Hand-drawn arrow that draws itself. */
const Arrow: React.FC<{ d: string; at: number; color?: string }> = ({ d, at, color = INK }) => {
  const t = useCurrentFrame();
  const p = prog(t, at, 10, Easing.out(Easing.quad));
  if (t < at) return null;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible", filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.4))" }}>
      <path d={d} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

/** Tiny doodle sticker (star / heart). */
const Doodle: React.FC<{ kind: "star" | "heart"; x: number; y: number; at: number; size?: number; color?: string }> = ({ kind, x, y, at, size = 60, color = "#FFD6E0" }) => {
  const t = useCurrentFrame();
  if (t < at) return null;
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 8, stiffness: 260 } });
  const wob = Math.sin((t - at) / 8) * 6;
  const path =
    kind === "star"
      ? "M30 4 L37 22 L56 23 L41 35 L46 54 L30 43 L14 54 L19 35 L4 23 L23 22 Z"
      : "M30 52 C 6 36 2 20 14 12 C 22 7 28 12 30 18 C 32 12 38 7 46 12 C 58 20 54 36 30 52 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" style={{ position: "absolute", left: x, top: y, transform: `scale(${sp}) rotate(${wob}deg)`, filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
      <path d={path} fill={color} stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
};

/** Warm, slightly grainy vlog grade over everything. */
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

/** A still with a slow handheld-ish drift. */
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
  // children move with the picture (e.g. words written on the page)
  return (
    <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, transformOrigin: origin }}>
      <Img src={staticFile(src)} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      {children}
    </AbsoluteFill>
  );
};

/** The day's screen recording: the whole app screen, status bar cropped off. */
const RecPartView: React.FC<{ ep: Episode; part: RecPart }> = ({ ep, part }) => {
  const { w, h, statusBar, bg, src } = ep.rec;
  const k = 1920 / (h - statusBar);
  const width = w * k;
  const muted = (part.rate ?? 1) > 1.3; // sped-up parts would sound chipmunked
  return (
    <AbsoluteFill style={{ background: bg }}>
      <OffthreadVideo
        src={staticFile(src)}
        startFrom={Math.round(part.from * FPS)}
        playbackRate={part.rate ?? 1}
        muted={muted}
        style={{ position: "absolute", left: (1080 - width) / 2, top: -statusBar * k, width, height: h * k }}
      />
    </AbsoluteFill>
  );
};

/** To-do list that ticks off line by line. */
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

/** The day's words written onto the notebook page, line by line (write-on). */
const NotebookWords: React.FC<{ words: string[]; at: number }> = ({ words, at }) => {
  const t = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 395, top: 715, width: 620, transform: "rotate(-9deg)", transformOrigin: "0 0" }}>
      {words.map((w, i) => {
        const start = at + i * 13;
        const p = prog(t, start, 14, Easing.inOut(Easing.quad));
        return (
          <div key={w} style={{ position: "relative", height: 98, fontFamily: F.hand, fontSize: 64, color: "#1d2a6b", opacity: 0.88, whiteSpace: "nowrap" }}>
            <span style={{ clipPath: `inset(0 ${100 - p * 100}% 0 0)`, display: "inline-block" }}>{w}</span>
          </div>
        );
      })}
    </div>
  );
};

export const ZeynepGun: React.FC<{ ep: Episode }> = ({ ep }) => {
  const S = layout(ep);
  const starts: number[] = [];
  let acc = S.app;
  for (const r of ep.parts) {
    starts.push(acc);
    acc += partLen(r);
  }
  const cues: Cue[] = [
    [4, "pop", 0.25],
    [S.desk + 6, "tick", 0.3],
    ...starts.map((st): Cue => [st, "tick", 0.22]),
    [S.note + 8, "scrub", 0.1],
    [S.note + 40, "scrub", 0.08],
    ...ep.todo.map((_, i): Cue => [S.end + 16 + i * 10, "tick", 0.32]),
    [S.end + 62, "pop", 0.25],
  ];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* 1 · sits down, sets the tea down */}
      <Sequence from={S.title} durationInFrames={S.desk - S.title}>
        <OffthreadVideo src={staticFile(ep.clips.sit)} volume={0.6} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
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
        <Still src={ep.clips.desk} dur={S.app - S.desk} origin="40% 35%" />
        <Hand x={700} y={300} at={3} size={96} rot={-6}>
          {ep.time}
        </Hand>
        <Arrow d="M 640 360 C 560 420 470 470 420 560" at={8} />
      </Sequence>
      {/* 3 · the day's lesson: cuts of the real recording as a tilted screen over the blurred desk */}
      <Sequence from={S.app} durationInFrames={S.smile - S.app}>
        <AbsoluteFill style={{ filter: "blur(18px) brightness(0.7)", transform: "scale(1.1)" }}>
          <Img src={staticFile(ep.clips.desk)} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        </AbsoluteFill>
      </Sequence>
      {ep.parts.map((r, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={partLen(r)}>
          <div
            style={{
              position: "absolute",
              left: 108,
              top: 330,
              width: 864,
              height: 1536,
              borderRadius: 44,
              overflow: "hidden",
              transform: `rotate(${i % 2 ? 1.2 : -1.5}deg)`,
              boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
            }}
          >
            <div style={{ width: 1080, height: 1920, transform: "scale(0.8)", transformOrigin: "0 0" }}>
              <RecPartView ep={ep} part={r} />
            </div>
          </div>
          <Hand x={540} y={215} at={2} size={r.label.length > 24 ? 70 : 84} rot={i % 2 ? 2 : -3} color={r.labelColor ?? INK}>
            {r.label}
          </Hand>
          {(r.rate ?? 1) > 2 ? (
            <Hand x={905} y={290} at={6} size={52} rot={8}>
              {`x${r.rate}`}
            </Hand>
          ) : null}
        </Sequence>
      ))}
      {/* 4 · smiling at the phone */}
      {ep.clips.smile ? (
        <Sequence from={S.smile} durationInFrames={S.note - S.smile}>
          <OffthreadVideo src={staticFile(ep.clips.smile)} startFrom={30} volume={0.6} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        </Sequence>
      ) : null}
      {/* 5 · today's words in the notebook */}
      <Sequence from={S.note} durationInFrames={S.end - S.note}>
        <Still src={ep.clips.notebook} dur={S.end - S.note} from={1.0} to={1.04}>
          <NotebookWords words={ep.words} at={4} />
        </Still>
        <Hand x={300} y={470} at={3} size={76} rot={-5}>
          bugünkü kelimeler
        </Hand>
      </Sequence>
      {/* 6 · stretch, the list ticks off */}
      <Sequence from={S.end} durationInFrames={S.total - S.end}>
        <OffthreadVideo src={staticFile(ep.clips.stretch)} volume={0.6} style={{ width: 1080, height: 1920, objectFit: "cover" }} />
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
