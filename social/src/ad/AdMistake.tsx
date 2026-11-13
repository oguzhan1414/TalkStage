// Ad 3 "Hatayı bul" (9:16, 18 s, Turkish on-screen text, works muted).
// A common Turkish-speaker mistake, a countdown to spot it, the fix with a
// one-line reason; twice more, faster; then the app catches your mistakes
// while you speak. Cuts on the 120 BPM grid (audio-src/make_music_ad.py "mistake").
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, easeOut, Highlight, PaperLines, Phone, prog, Tick } from "../lib/parts";
import { C, F, sticker } from "../lib/theme";
import { AdSound, Chip, CountdownRing, Cue, EndCard, FPS, RED } from "./common";

export const T = { r1: 0, count: [30, 55, 80], reveal1: 105, r2: 150, r3: 255, app: 345, screens: [360, 400], end: 435 };
export const MISTAKE_FRAMES = 540;

/** Scene wrapper: slides in from the right, out to the left (whip with blur). */
export const Whip: React.FC<{ dur: number; children: React.ReactNode; bg?: string; enter?: boolean }> = ({ dur, children, bg = C.cream, enter = true }) => {
  const t = useCurrentFrame();
  const inP = enter ? prog(t, 0, 7, easeOut) : 1;
  const outP = prog(t, dur - 7, 7, Easing.in(Easing.cubic));
  const x = (1 - inP) * 1080 - outP * 1080;
  const blur = (1 - inP + outP) * 18;
  return (
    <AbsoluteFill style={{ background: bg, transform: `translateX(${x}px)`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }}>
      {bg === C.cream ? <PaperLines /> : null}
      {children}
    </AbsoluteFill>
  );
};

type Word = { w: string; wrong?: boolean; fix?: string };

/** A sentence card where wrong words get struck through and the fix pops in above them. */
const Sentence: React.FC<{ words: Word[]; at: number; reveal: number; size?: number }> = ({ words, at, reveal, size = 104 }) => {
  const t = useCurrentFrame();
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 11, stiffness: 200 } });
  const strike = prog(t, reveal, 6);
  const fixIn = spring({ frame: t - reveal - 6, fps: FPS, config: { damping: 9, stiffness: 260 } });
  const done = t >= reveal + 10;
  return (
    <div
      style={{
        background: done ? "#E9FBF2" : C.white,
        borderRadius: 40,
        padding: "70px 50px 50px",
        ...sticker(1, C.ink, 7),
        transform: `scale(${sp}) rotate(${(1 - sp) * -4}deg)`,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "0 28px",
        maxWidth: 960,
      }}
    >
      {words.map((wd, i) => (
        <span key={i} style={{ position: "relative", fontFamily: F.poster, fontSize: size, color: wd.wrong && strike > 0 ? RED : C.ink, lineHeight: 1.1 }}>
          {wd.w}
          {wd.wrong ? (
            <>
              <span style={{ position: "absolute", left: -8, right: -8, top: "54%", height: 14, background: RED, borderRadius: 8, transform: `scaleX(${strike}) rotate(-4deg)`, transformOrigin: "0 50%" }} />
              {wd.fix ? (
                <span style={{ position: "absolute", left: "50%", top: -size * 0.62, transform: `translateX(-50%) scale(${fixIn}) rotate(-5deg)`, fontFamily: F.hand, fontSize: size * 0.82, color: "#18A35E", whiteSpace: "nowrap" }}>{wd.fix}</span>
              ) : null}
            </>
          ) : null}
        </span>
      ))}
    </div>
  );
};

/** Mivo's one-line explanation at the bottom. */
const MivoNote: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => {
  const t = useCurrentFrame();
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 11, stiffness: 200 } });
  if (t < at) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1380, display: "flex", alignItems: "center", gap: 26, transform: `translateY(${(1 - sp) * 400}px)` }}>
      <div style={{ width: 200, height: 200, borderRadius: "50%", background: C.lilac, border: `7px solid ${C.ink}`, overflow: "hidden", flexShrink: 0 }}>
        <Img src={staticFile("mivo/bust.webp")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 15%" }} />
      </div>
      <div style={{ background: C.white, borderRadius: 36, padding: "24px 34px 28px", fontFamily: F.body, fontWeight: 800, fontSize: 52, color: C.ink, lineHeight: 1.2, ...sticker(1, C.ink, 6) }}>{children}</div>
    </div>
  );
};

const Top: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => {
  const t = useCurrentFrame();
  const sp = spring({ frame: t - at, fps: FPS, config: { damping: 10, stiffness: 240 } });
  return (
    <div style={{ position: "absolute", top: 250, width: 1080, display: "flex", justifyContent: "center" }}>
      <Chip scale={sp} size={54}>
        {children}
      </Chip>
    </div>
  );
};

const Round1: React.FC = () => {
  const t = useCurrentFrame();
  const n = t < T.count[1] ? 3 : t < T.count[2] ? 2 : 1;
  const ringP = interpolate(t, [T.count[0], T.reveal1], [0, 1], clamp);
  const ringIn = spring({ frame: t - T.count[0] + 4, fps: FPS, config: { damping: 10, stiffness: 220 } });
  const ringOut = prog(t, T.reveal1 - 2, 6);
  const pulse = 1 + Math.max(0, Math.sin(((t - T.count[0]) / 25) * Math.PI * 2)) * 0.06;
  return (
    <Whip dur={T.r2 - T.r1} enter={false}>
      <Top at={2}>Bu cümlede bir hata var.</Top>
      <div style={{ position: "absolute", top: 520, width: 1080, display: "flex", justifyContent: "center" }}>
        <Sentence words={[{ w: "I" }, { w: "am", wrong: true }, { w: "agree" }, { w: "with" }, { w: "you." }]} at={6} reveal={T.reveal1} />
      </div>
      {t < T.reveal1 + 4 ? (
        <div style={{ position: "absolute", top: 1060, width: 1080, display: "flex", flexDirection: "column", alignItems: "center", gap: 24, opacity: 1 - ringOut, transform: `scale(${ringIn * pulse})` }}>
          <CountdownRing n={n} p={ringP} />
          <div style={{ fontFamily: F.poster, fontSize: 80, color: C.ink }}>Buldun mu?</div>
        </div>
      ) : null}
      {t >= T.reveal1 + 10 ? (
        <div style={{ position: "absolute", top: 440, right: 90, transform: `scale(${spring({ frame: t - T.reveal1 - 10, fps: FPS, config: { damping: 8 } })})` }}>
          <Tick size={110} />
        </div>
      ) : null}
      <MivoNote at={T.reveal1 + 14}>
        <Highlight p={prog(t, T.reveal1 + 22, 8)}>agree</Highlight> zaten fiil. Önüne <span style={{ color: RED }}>am</span> gelmez.
      </MivoNote>
    </Whip>
  );
};

const Round2: React.FC = () => {
  const t = useCurrentFrame();
  const reveal = 30;
  const q = t >= 10 && t < reveal ? spring({ frame: t - 10, fps: FPS, config: { damping: 7, stiffness: 300 } }) : 0;
  return (
    <Whip dur={T.r3 - T.r2}>
      <Top at={2}>Bir tane daha:</Top>
      <div style={{ position: "absolute", top: 560, width: 1080, display: "flex", justifyContent: "center" }}>
        <Sentence words={[{ w: "She" }, { w: "go", wrong: true, fix: "goes" }, { w: "to" }, { w: "school." }]} at={4} reveal={reveal} />
      </div>
      {q > 0 ? (
        <div style={{ position: "absolute", top: 1000, width: 1080, textAlign: "center", fontFamily: F.poster, fontSize: 260, color: C.flame, transform: `scale(${q}) rotate(${Math.sin(t) * 6}deg)` }}>?</div>
      ) : null}
      <MivoNote at={reveal + 12}>
        <b>he / she / it</b> varsa fiile <Highlight p={prog(t, reveal + 20, 8)}>-s</Highlight> gelir.
      </MivoNote>
    </Whip>
  );
};

const Round3: React.FC = () => {
  const t = useCurrentFrame();
  const qIn = spring({ frame: t - 4, fps: FPS, config: { damping: 11, stiffness: 220 } });
  const aIn = spring({ frame: t - 12, fps: FPS, config: { damping: 11, stiffness: 220 } });
  const swap = t >= 48;
  const swapSp = spring({ frame: t - 48, fps: FPS, config: { damping: 9, stiffness: 260 } });
  const robot = t >= 24 && !swap;
  const bubble = (txt: string, mine: boolean, sp: number, bg: string) => (
    <div style={{ alignSelf: mine ? "flex-end" : "flex-start", background: bg, borderRadius: 40, padding: "24px 40px 28px", fontFamily: F.poster, fontSize: 84, color: C.ink, ...sticker(1, C.ink, 6), transform: `scale(${sp})`, transformOrigin: mine ? "100% 50%" : "0 50%", maxWidth: 900 }}>
      {txt}
    </div>
  );
  return (
    <Whip dur={T.app - T.r3}>
      <Top at={2}>Peki bu?</Top>
      <div style={{ position: "absolute", top: 480, left: 70, right: 70, display: "flex", flexDirection: "column", gap: 40 }}>
        {bubble("How are you?", false, qIn, C.white)}
        {swap ? bubble("Pretty good, you?", true, swapSp, C.mint) : bubble("I'm fine, thank you. And you?", true, aIn, C.sky)}
      </div>
      {robot ? (
        <div style={{ position: "absolute", top: 1000, width: 1080, textAlign: "center", transform: `rotate(-4deg) scale(${spring({ frame: t - 24, fps: FPS, config: { damping: 8, stiffness: 300 } })})` }}>
          <span style={{ display: "inline-block", border: `8px solid ${RED}`, color: RED, borderRadius: 20, padding: "6px 34px", fontFamily: F.poster, fontSize: 96 }}>DERS KİTABI</span>
        </div>
      ) : null}
      <MivoNote at={swap ? 54 : 999}>Yanlış değil ama kimse böyle konuşmaz. Doğalı bu.</MivoNote>
    </Whip>
  );
};

const App: React.FC = () => {
  const t = useCurrentFrame();
  const titleIn = spring({ frame: t, fps: FPS, config: { damping: 10, stiffness: 220 } });
  const titleUp = prog(t, T.screens[0] - T.app - 4, 10, easeInOut);
  const phoneIn = spring({ frame: t - (T.screens[0] - T.app - 4), fps: FPS, config: { damping: 12, stiffness: 150 } });
  const idx = t >= T.screens[1] - T.app ? 1 : 0;
  const labels = ["Her hatan Hata Defterine düşer", "Sonra Mivo ile tekrar konuşursun"];
  const labelSp = spring({ frame: t - (T.screens[idx] - T.app) - 3, fps: FPS, config: { damping: 10, stiffness: 260 } });
  return (
    <AbsoluteFill style={{ background: idx ? C.sky : C.sun }}>
      <div style={{ position: "absolute", top: interpolate(titleUp, [0, 1], [640, 165]), width: 1080, textAlign: "center", transform: `scale(${interpolate(titleUp, [0, 1], [1, 0.56]) * titleIn})`, transformOrigin: "50% 0" }}>
        <div style={{ fontFamily: F.poster, fontSize: 120, color: C.ink, lineHeight: 1.05 }}>Spekvia konuşurken</div>
        <div style={{ fontFamily: F.poster, fontSize: 120, color: C.ink, lineHeight: 1.05 }}>
          hatanı <Highlight p={prog(t, 6, 8)} color={C.white}>anında</Highlight> yakalar.
        </div>
      </div>
      {t >= T.screens[0] - T.app - 4 ? (
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - phoneIn) * 1200}px)` }}>
          <Phone screens={T.screens.map((at, i) => ({ at: at - T.app, src: i ? "screens/tr/mk-talk.webp" : "screens/tr/mk-mistakes.webp" }))} x={540} y={1045} w={520} rotate={idx ? 2 : -2} />
          <div style={{ position: "absolute", top: 1670, width: 1080, display: "flex", justifyContent: "center" }}>
            <div style={{ background: C.ink, color: C.white, borderRadius: 999, padding: "18px 40px 22px", fontFamily: F.poster, fontSize: 54, transform: `scale(${labelSp}) rotate(-1.5deg)`, whiteSpace: "nowrap" }}>{labels[idx]}</div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const CUES: Cue[] = [
  [2, "pop_low", 0.45],
  [6, "whoosh_short", 0.4],
  [8, "pop", 0.45],
  ...T.count.map((at): Cue => [at, "tick", 0.6]),
  ...T.count.map((at): Cue => [at, "pop_high", 0.3]),
  [T.reveal1, "zip", 0.75],
  [T.reveal1 + 10, "ding", 0.5],
  [T.reveal1 + 14, "whoosh_short", 0.35],
  [T.reveal1 + 22, "pop", 0.35],
  [T.r2 - 6, "whoosh", 0.45],
  [T.r2 + 4, "pop", 0.45],
  [T.r2 + 10, "pop_high", 0.4],
  [T.r2 + 30, "zip", 0.75],
  [T.r2 + 36, "ding", 0.45],
  [T.r2 + 42, "whoosh_short", 0.35],
  [T.r3 - 6, "whoosh", 0.45],
  [T.r3 + 4, "pop", 0.4],
  [T.r3 + 12, "pop", 0.4],
  [T.r3 + 24, "hit", 0.6],
  [T.r3 + 48, "swipe", 0.45],
  [T.r3 + 50, "ding_low", 0.4],
  [T.r3 + 54, "whoosh_short", 0.35],
  [T.app - 6, "whoosh_big", 0.5],
  [T.app, "pop_low", 0.5],
  [T.screens[0], "whoosh_big", 0.45],
  [T.screens[1], "shutter", 0.5],
  [T.screens[1] + 3, "pop_high", 0.35],
  [T.end, "tada", 0.6],
  [T.end + 4, "confetti", 0.5],
  [T.end + 24, "pop", 0.45],
];

export const AdMistake: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <Sequence from={T.r1} durationInFrames={T.r2 - T.r1}>
      <Round1 />
    </Sequence>
    <Sequence from={T.r2} durationInFrames={T.r3 - T.r2}>
      <Round2 />
    </Sequence>
    <Sequence from={T.r3} durationInFrames={T.app - T.r3}>
      <Round3 />
    </Sequence>
    <Sequence from={T.app} durationInFrames={T.end - T.app}>
      <App />
    </Sequence>
    <Sequence from={T.end} durationInFrames={MISTAKE_FRAMES - T.end}>
      <EndCard line1="Hata yapmaktan korkma." mark="Konuşarak" rest="öğren." pose="success" />
    </Sequence>
    <AdSound music="music-ad-mistake.wav" cues={CUES} />
  </AbsoluteFill>
);
