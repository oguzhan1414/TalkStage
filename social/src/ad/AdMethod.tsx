// "Method" ad (9:16, 22.5 s, Turkish on-screen text, works muted).
// Hook: a long streak that still can't make a sentence. The usual drill
// methods get scribbled out (generic, code-drawn mockups: no competitor names,
// logos, mascots or UI). The real problem: freezing when someone speaks to you.
// Then Spekvia's real screens and the end card. Cuts sit on the 120 BPM grid
// of audio-src/make_music_ad.py (one beat = 15 frames).
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, easeOut, Highlight, Mivo, PaperLines, Phone, prog } from "../lib/parts";
import { C, F, sticker } from "../lib/theme";

export const T = {
  hook: 0,
  old: 75,
  cards: [75, 105, 135, 165],
  verdict: 195,
  cafe: 225,
  freeze: 285,
  crack: 318,
  app: 330,
  screens: [345, 405, 465, 525],
  end: 585,
};
export const AD_FRAMES = 675;

const RED = "#E5383B";
const FPS = 30;

// ------------------------------------------------------------------ helpers
const Flame: React.FC<{ size: number; out?: number }> = ({ size, out = 0 }) => {
  const f = useCurrentFrame();
  const flick = 1 + Math.sin(f / 2.3) * 0.04 * (1 - out);
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" style={{ overflow: "visible" }}>
      <g transform={`translate(50 115) scale(${flick * (1 - out * 0.85)} ${flick * (1 - out * 0.9)}) translate(-50 -115)`}>
        <path d="M50 4 C 62 30 92 44 88 78 C 85 102 68 116 50 116 C 30 116 12 102 12 80 C 12 58 28 50 32 30 C 42 44 44 52 46 58 C 52 40 52 22 50 4 Z" fill={C.flame} stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />
        <path d="M50 60 C 58 72 68 80 64 96 C 62 106 56 110 50 110 C 42 110 36 104 36 94 C 36 84 44 78 46 68 Z" fill={C.sun} />
      </g>
      {out > 0
        ? [0, 1, 2].map((i) => (
            <circle key={i} cx={46 + i * 6} cy={60 - out * 90 - i * 18} r={10 + i * 4} fill="rgba(255,255,255,0.35)" opacity={1 - out} />
          ))
        : null}
    </svg>
  );
};

/** Red marker scribble that draws across a w×h box. */
const Scribble: React.FC<{ w: number; h: number; p: number; seed?: number }> = ({ w, h, p, seed = 0 }) => {
  const pts: string[] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w * 0.9 + w * 0.05;
    const y = i % 2 === 0 ? h * (0.18 + ((seed + i) % 3) * 0.04) : h * (0.78 - ((seed + i) % 2) * 0.05);
    pts.push(`${i === 0 ? "M" : "L"} ${x} ${y}`);
  }
  const d = pts.join(" ") + ` M ${w * 0.05} ${h * 0.92} L ${w * 0.95} ${h * 0.08}`;
  const len = 6000;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
      <path d={d} fill="none" stroke={RED} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} opacity={0.92} />
    </svg>
  );
};

const Card: React.FC<{ children: React.ReactNode; w?: number; h?: number; bg?: string }> = ({ children, w = 780, h = 560, bg = C.white }) => (
  <div
    style={{
      position: "relative",
      width: w,
      height: h,
      background: bg,
      borderRadius: 44,
      ...sticker(1, C.ink, 7),
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      overflow: "visible",
    }}
  >
    {children}
  </div>
);

const Finger: React.FC<{ x: number; y: number; press: number }> = ({ x, y, press }) => (
  <svg width={110} height={140} viewBox="0 0 110 140" style={{ position: "absolute", left: x, top: y, transform: `scale(${1 - press * 0.12})`, transformOrigin: "30% 10%" }}>
    <path d="M30 10 C 30 0 46 0 46 10 L 46 60 L 80 66 C 96 70 100 80 98 96 L 92 130 L 36 130 L 14 88 C 8 76 20 68 30 78 Z" fill="#F2C6A0" stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />
    {press > 0.5 ? <circle cx={38} cy={4} r={26 * press} fill="none" stroke={C.ink} strokeWidth={5} opacity={1 - press * 0.6} /> : null}
  </svg>
);

// ------------------------------------------------------------------ the four "old method" mockups
const Flashcard: React.FC<{ t: number }> = ({ t }) => {
  const flip = prog(t, 6, 8, easeInOut);
  const sx = Math.abs(Math.cos(flip * Math.PI));
  const back = flip > 0.5;
  return (
    <div style={{ transform: `scaleX(${Math.max(0.02, sx)})` }}>
      <Card bg={back ? C.ice : C.white}>
        <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 40, color: "rgba(27,22,71,0.45)" }}>{back ? "TÜRKÇESİ" : "KELİME 38/500"}</div>
        <div style={{ fontFamily: F.poster, fontSize: 170, color: C.ink }}>{back ? "elma" : "apple"}</div>
      </Card>
    </div>
  );
};

const MultipleChoice: React.FC<{ t: number }> = ({ t }) => {
  const press = prog(t, 6, 4) * (1 - prog(t, 10, 4));
  const picked = t >= 9;
  return (
    <Card>
      <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 64, color: C.ink, marginBottom: 40 }}>She ___ a student.</div>
      <div style={{ display: "flex", gap: 28 }}>
        {["am", "is", "are"].map((o) => (
          <div
            key={o}
            style={{
              width: 190,
              height: 120,
              borderRadius: 28,
              border: `6px solid ${C.ink}`,
              background: picked && o === "is" ? C.mint : C.cream,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: F.poster,
              fontSize: 72,
              color: C.ink,
              boxShadow: `0 8px 0 ${C.ink}`,
            }}
          >
            {o}
          </div>
        ))}
      </div>
      <Finger x={380 + (1 - prog(t, 0, 6)) * 260} y={330 + (1 - prog(t, 0, 6)) * 200} press={press} />
    </Card>
  );
};

const WordTiles: React.FC<{ t: number }> = ({ t }) => {
  const words = ["I", "am", "a", "student"];
  const order = [0, 1, 2, 3];
  const scrambled = [3, 0, 2, 1];
  return (
    <Card>
      <div style={{ display: "flex", gap: 18, marginBottom: 60, height: 120 }}>
        {order.map((i) => {
          const p = prog(t, 2 + i * 3, 6, Easing.out(Easing.back(2)));
          return (
            <div key={i} style={{ minWidth: 120, height: 110, borderBottom: `6px solid rgba(27,22,71,0.3)`, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
              <div style={{ opacity: p, transform: `translateY(${(1 - p) * 180}px)`, padding: "8px 26px", borderRadius: 22, border: `6px solid ${C.ink}`, background: C.sky, fontFamily: F.poster, fontSize: 62, color: C.ink }}>{words[i]}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 18 }}>
        {scrambled.map((i) => {
          const gone = t >= 2 + order.indexOf(i) * 3;
          return (
            <div key={i} style={{ padding: "8px 26px", borderRadius: 22, border: `6px dashed rgba(27,22,71,0.3)`, fontFamily: F.poster, fontSize: 62, color: gone ? "transparent" : C.ink, background: gone ? "transparent" : C.sky }}>
              {words[i]}
            </div>
          );
        })}
      </div>
    </Card>
  );
};

const StreakNag: React.FC<{ t: number }> = ({ t }) => {
  const sh = t < 14 ? Math.sin(t * 2.4) * 10 : 0;
  return (
    <div style={{ transform: `translateX(${sh}px)` }}>
      <Card h={420}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, padding: "0 50px" }}>
          <Flame size={150} />
          <div>
            <div style={{ fontFamily: F.poster, fontSize: 74, color: C.ink, lineHeight: 1.02 }}>Serin bitmek üzere!</div>
            <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 46, color: "rgba(27,22,71,0.6)", marginTop: 12 }}>Kaybetmemek için 2 dk ders yap</div>
          </div>
        </div>
      </Card>
    </div>
  );
};

const OLD = [
  { C: Flashcard, label: "Kart ezberle" },
  { C: MultipleChoice, label: "Şık işaretle" },
  { C: WordTiles, label: "Kelime diz" },
  { C: StreakNag, label: "Seriyi kurtar" },
];

// ------------------------------------------------------------------ scenes
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const count = Math.round(interpolate(f, [2, 26], [1, 187], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const pop = spring({ frame: f - 26, fps: FPS, config: { damping: 9, stiffness: 260 } });
  const out = prog(f, 52, 14);
  const lineP = (i: number) => spring({ frame: f - (34 + i * 7), fps: FPS, config: { damping: 11, stiffness: 220 } });
  const crack = f >= 52;
  const shake = f >= 52 && f < 60 ? Math.sin(f * 3) * 12 : 0;
  return (
    <AbsoluteFill style={{ background: C.ink, transform: `translateX(${shake}px)` }}>
      <div style={{ position: "absolute", top: 480, width: 1080, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 20 }}>
        <Flame size={230} out={out} />
        <div style={{ fontFamily: F.poster, fontSize: 300, lineHeight: 0.9, color: C.white, transform: `scale(${1 + pop * 0.08 - 0.08 * Math.min(1, pop)})` }}>{count}</div>
      </div>
      <div style={{ position: "absolute", top: 880, width: 1080, textAlign: "center", fontFamily: F.body, fontWeight: 800, fontSize: 64, color: "rgba(255,255,255,0.7)", opacity: prog(f, 24, 6) }}>
        günlük seri
      </div>
      {crack ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <path d="M 640 420 L 600 540 L 660 590 L 590 720 L 640 780 L 610 880" fill="none" stroke={C.white} strokeWidth={8} strokeDasharray={900} strokeDashoffset={900 * (1 - prog(f, 52, 5))} strokeLinejoin="round" />
        </svg>
      ) : null}
      <div style={{ position: "absolute", top: 1120, width: 1080, textAlign: "center" }}>
        {["Hâlâ tek cümle", "kuramıyor musun?"].map((l, i) => (
          <div key={i} style={{ fontFamily: F.poster, fontSize: 112, lineHeight: 1.08, color: C.white, opacity: Math.min(1, lineP(i) * 1.5), transform: `translateY(${(1 - lineP(i)) * 60}px)` }}>
            {i === 1 ? (
              <>
                <Highlight p={prog(f, 46, 8)} color={C.flame}>
                  kuramıyor
                </Highlight>{" "}
                musun?
              </>
            ) : (
              l
            )}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const OldMethods: React.FC = () => {
  const f = useCurrentFrame() + T.old; // absolute frame
  const idx = T.cards.findLastIndex((c) => f >= c);
  const verdict = f >= T.verdict;
  return (
    <AbsoluteFill>
      <PaperLines />
      <div style={{ position: "absolute", top: 250, width: 1080, display: "flex", justifyContent: "center" }}>
        <div style={{ background: C.ink, color: C.white, borderRadius: 999, padding: "14px 40px", fontFamily: F.body, fontWeight: 800, fontSize: 46, transform: `scale(${spring({ frame: f - T.old, fps: FPS, config: { damping: 11 } })})` }}>
          Çoğu uygulamada İngilizce:
        </div>
      </div>
      {!verdict && idx >= 0
        ? (() => {
            const at = T.cards[idx];
            const t = f - at;
            const { C: Mock, label } = OLD[idx];
            const enter = prog(t, 0, 6, easeOut);
            const leave = prog(t, 26, 4, Easing.in(Easing.cubic));
            const dir = idx % 2 === 0 ? 1 : -1;
            const scrib = prog(t, 15, 7, Easing.out(Easing.quad));
            return (
              <>
                <div
                  style={{
                    position: "absolute",
                    left: 540,
                    top: 880,
                    transform: `translate(-50%, -50%) translateX(${(1 - enter) * 1100 * dir - leave * 1100 * dir}px) rotate(${(1 - enter) * 8 * dir + (t >= 15 ? -2 * dir : 0)}deg)`,
                    filter: enter < 1 || leave > 0 ? `blur(${(1 - enter + leave) * 14}px)` : undefined,
                  }}
                >
                  <Mock t={t} />
                  <div style={{ position: "absolute", inset: 0 }}>
                    <Scribble w={780} h={idx === 3 ? 420 : 560} p={scrib} seed={idx} />
                  </div>
                </div>
                <div
                  style={{
                    position: "absolute",
                    top: 1290,
                    width: 1080,
                    textAlign: "center",
                    fontFamily: F.poster,
                    fontSize: 104,
                    color: C.ink,
                    opacity: prog(t, 2, 4) * (1 - leave),
                    transform: `scale(${spring({ frame: t - 2, fps: FPS, config: { damping: 10, stiffness: 260 } })})`,
                  }}
                >
                  <span style={{ position: "relative" }}>
                    {label}
                    <span style={{ position: "absolute", left: -10, right: -10, top: "52%", height: 14, background: RED, borderRadius: 8, transform: `scaleX(${scrib}) rotate(-2deg)`, transformOrigin: "0 50%" }} />
                  </span>
                </div>
              </>
            );
          })()
        : null}
      {verdict ? <Verdict t={f - T.verdict} /> : null}
    </AbsoluteFill>
  );
};

const Verdict: React.FC<{ t: number }> = ({ t }) => {
  // the four crossed-out cards crumple into the middle, two hard lines
  const crumple = prog(t, 0, 10, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill>
      {[0, 1, 2, 3].map((i) => {
        const gx = i % 2 === 0 ? 300 : 780;
        const gy = i < 2 ? 640 : 1040;
        const x = gx + (540 - gx) * crumple;
        const y = gy + (840 - gy) * crumple;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${0.42 * (1 - crumple * 0.85)}) rotate(${crumple * (i % 2 ? 160 : -140)}deg)`, opacity: 1 - prog(t, 10, 4) }}>
            <Card>
              <div style={{ fontFamily: F.poster, fontSize: 110, color: "rgba(27,22,71,0.5)" }}>{OLD[i].label}</div>
            </Card>
            <div style={{ position: "absolute", inset: 0 }}>
              <Scribble w={780} h={560} p={1} seed={i} />
            </div>
          </div>
        );
      })}
      {[
        { at: 0, text: "Ezber var.", y: 700 },
        { at: 15, text: "Konuşma yok.", y: 900 },
      ].map(({ at, text, y }) => {
        const sp = spring({ frame: t - at - 2, fps: FPS, config: { damping: 9, stiffness: 300 } });
        if (t < at + 2) return null;
        return (
          <div key={text} style={{ position: "absolute", top: y, width: 1080, textAlign: "center", fontFamily: F.poster, fontSize: 150, color: at ? RED : C.ink, transform: `scale(${2 - sp}) rotate(${at ? -3 : 2}deg)`, opacity: Math.min(1, sp * 2) }}>
            {text}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Cafe: React.FC = () => {
  const real = useCurrentFrame() + T.cafe;
  const frozen = real >= T.freeze;
  const f = Math.min(real, T.freeze); // everything stops at the freeze
  const rosaIn = spring({ frame: f - T.cafe, fps: FPS, config: { damping: 12, stiffness: 160 } });
  const q = "Hi! What can I get you?";
  const qChars = Math.floor(interpolate(f, [T.cafe + 8, T.cafe + 26], [0, q.length], clamp));
  const meIn = spring({ frame: f - (T.cafe + 34), fps: FPS, config: { damping: 12, stiffness: 180 } });
  const stutter = ["I…", "ııı…", "a… ııı…"];
  const sIdx = Math.min(stutter.length - 1, Math.max(0, Math.floor((f - (T.cafe + 38)) / 8)));
  const ice = prog(real, T.freeze, 6);
  const crack = prog(real, T.crack, 6);
  const words = [
    { text: "Kelimeleri biliyorsun.", at: T.freeze + 4, y: 1180, color: C.ink },
    { text: "Ama konuşurken donuyorsun.", at: T.freeze + 14, y: 1320, color: C.iceInk },
  ];
  return (
    <AbsoluteFill>
      <PaperLines />
      {/* Rosa asks */}
      <div style={{ position: "absolute", left: 80, top: 320, transform: `translateX(${(1 - rosaIn) * -600}px)` }}>
        <div style={{ width: 300, height: 300, borderRadius: "50%", overflow: "hidden", border: `7px solid ${C.ink}`, background: C.bubble }}>
          <Img src={staticFile("cast/rosa.webp")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 400, top: 360, maxWidth: 600, opacity: qChars > 0 ? 1 : 0 }}>
        <div style={{ background: C.white, borderRadius: 40, padding: "26px 36px", fontFamily: F.body, fontWeight: 800, fontSize: 62, color: C.ink, ...sticker(1, C.ink, 6) }}>
          {q.slice(0, qChars)}
          <span style={{ opacity: 0 }}>{q.slice(qChars)}</span>
        </div>
      </div>
      {/* you: stuck */}
      <div style={{ position: "absolute", right: 70, top: 760, transform: `translateY(${(1 - meIn) * 500}px)`, opacity: meIn > 0.02 ? 1 : 0 }}>
        <div style={{ background: C.sun, borderRadius: 40, padding: "26px 40px", fontFamily: F.poster, fontSize: 92, color: C.ink, ...sticker(1, C.ink, 6), transform: `rotate(${frozen ? 0 : Math.sin(f / 2) * 2}deg)` }}>
          {stutter[sIdx]}
        </div>
        <svg width={60} height={80} viewBox="0 0 60 80" style={{ position: "absolute", right: -16, top: -60, opacity: f > T.cafe + 44 ? 1 : 0 }}>
          <path d="M30 4 C 40 26 54 40 54 54 A 24 24 0 0 1 6 54 C 6 40 20 26 30 4 Z" fill={C.sky} stroke={C.ink} strokeWidth={5} />
        </svg>
      </div>
      {/* freeze: icy tint + frost edge */}
      <AbsoluteFill style={{ background: `rgba(147,213,255,${0.42 * ice})`, boxShadow: `inset 0 0 ${180 * ice}px rgba(255,255,255,${0.9 * ice})` }} />
      {words.map((w) => {
        if (real < w.at) return null;
        const sp = spring({ frame: real - w.at, fps: FPS, config: { damping: 11, stiffness: 240 } });
        return (
          <div key={w.text} style={{ position: "absolute", top: w.y, width: 1080, display: "flex", justifyContent: "center" }}>
            <div style={{ background: C.white, borderRadius: 30, padding: "14px 34px 18px", fontFamily: F.poster, fontSize: 82, color: w.color, ...sticker(1, C.ink, 6), transform: `scale(${sp})` }}>{w.text}</div>
          </div>
        );
      })}
      {crack > 0 ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          {[
            "M 540 960 L 420 760 L 460 600 L 300 380",
            "M 540 960 L 700 820 L 680 640 L 860 420",
            "M 540 960 L 380 1100 L 300 1400",
            "M 540 960 L 760 1160 L 820 1500",
          ].map((d, i) => (
            <path key={i} d={d} fill="none" stroke={C.white} strokeWidth={10} strokeDasharray={1200} strokeDashoffset={1200 * (1 - crack)} strokeLinejoin="round" />
          ))}
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

const SCREENS = [
  { src: "screens/tr/mk-talk.webp", label: "Mivo ile sesli konuş", bg: C.sky },
  { src: "screens/tr/mk-mistakes.webp", label: "Hatanı anında düzeltir", bg: C.bubble },
  { src: "screens/tr/pronounce.webp", label: "Telaffuzunu çalıştırır", bg: C.mint },
  { src: "screens/tr/mk-today.webp", label: "Her gün kısa, hikâyeli ders", bg: C.lilac },
];

const App: React.FC = () => {
  const f = useCurrentFrame() + T.app;
  const sIdx = Math.max(0, T.screens.findLastIndex((s) => f >= s));
  const bg = f < T.screens[0] ? C.sun : SCREENS[sIdx].bg;
  const titleIn = spring({ frame: f - T.app, fps: FPS, config: { damping: 10, stiffness: 220 } });
  const titleUp = prog(f, T.screens[0] - 4, 10, easeInOut);
  const phoneIn = spring({ frame: f - (T.screens[0] - 4), fps: FPS, config: { damping: 12, stiffness: 150 } });
  const swap = T.screens.findLastIndex((s) => f >= s);
  const kick = swap >= 0 ? spring({ frame: f - T.screens[swap], fps: FPS, config: { damping: 8, stiffness: 240 } }) : 1;
  const rot = (swap % 2 === 0 ? -3 : 3) * (1 - kick) + (swap % 2 === 0 ? -2 : 2);
  const flash = swap > 0 ? 1 - prog(f, T.screens[swap], 4) : 0;
  const label = SCREENS[sIdx];
  const labelSp = spring({ frame: f - T.screens[sIdx] - 3, fps: FPS, config: { damping: 10, stiffness: 260 } });
  // mic pulse on the talk screen
  const micRings = f >= T.screens[0] + 6 && f < T.screens[1];
  return (
    <AbsoluteFill style={{ background: bg }}>
      <PaperLines color="transparent" />
      <div
        style={{
          position: "absolute",
          top: interpolate(titleUp, [0, 1], [700, 165]),
          width: 1080,
          textAlign: "center",
          transform: `scale(${interpolate(titleUp, [0, 1], [1, 0.56]) * titleIn})`,
          transformOrigin: "50% 0",
        }}
      >
        <div style={{ fontFamily: F.poster, fontSize: 132, color: C.ink, lineHeight: 1.04 }}>Spekvia'da</div>
        <div style={{ fontFamily: F.poster, fontSize: 132, color: C.ink, lineHeight: 1.04 }}>
          <Highlight p={prog(f, T.app + 6, 8)} color={C.white}>
            konuşarak
          </Highlight>{" "}
          öğrenirsin.
        </div>
      </div>
      {f >= T.screens[0] - 4 ? (
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - phoneIn) * 1200}px)` }}>
          <Phone screens={T.screens.map((at, i) => ({ at: at - T.app, src: SCREENS[i].src }))} x={540} y={1045} w={520} rotate={rot} />
          {micRings ? (
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
              {[0, 1, 2].map((k) => {
                const t = ((f - T.screens[0] + k * 10) % 30) / 30;
                return <circle key={k} cx={540} cy={1455} r={60 + t * 120} fill="none" stroke={C.violet} strokeWidth={8} opacity={1 - t} />;
              })}
            </svg>
          ) : null}
          {sIdx === 1 ? (
            <div
              style={{
                position: "absolute",
                left: 640,
                top: 470,
                background: C.white,
                borderRadius: 26,
                padding: "12px 26px 16px",
                fontFamily: F.poster,
                fontSize: 66,
                color: C.ink,
                ...sticker(1, C.ink, 5),
                transform: `rotate(6deg) scale(${spring({ frame: f - T.screens[1] - 8, fps: FPS, config: { damping: 9, stiffness: 240 } })})`,
              }}
            >
              I{" "}
              <span style={{ position: "relative", color: RED }}>
                am
                <span style={{ position: "absolute", left: -6, right: -6, top: "50%", height: 9, background: RED, transform: `scaleX(${prog(f, T.screens[1] + 16, 6)})`, transformOrigin: "0 50%" }} />
              </span>{" "}
              agree
            </div>
          ) : null}
          <div style={{ position: "absolute", top: 1670, width: 1080, display: "flex", justifyContent: "center" }}>
            <div style={{ background: C.ink, color: C.white, borderRadius: 999, padding: "18px 46px 22px", fontFamily: F.poster, fontSize: 72, transform: `scale(${labelSp}) rotate(-1.5deg)`, ...sticker(1, C.white, 0) }}>
              {label.label}
            </div>
          </div>
        </div>
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{ background: C.white, opacity: flash * 0.7 }} /> : null}
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame() + T.end;
  const t = f - T.end;
  const mark = spring({ frame: t - 2, fps: FPS, config: { damping: 10, stiffness: 200 } });
  const pill = spring({ frame: t - 24, fps: FPS, config: { damping: 9, stiffness: 220 } });
  const bounce = Math.abs(Math.sin(t / 7)) * 10 * pill;
  return (
    <AbsoluteFill>
      <PaperLines />
      <div style={{ position: "absolute", top: 210, width: 1080, display: "flex", justifyContent: "center", transform: `scale(${mark})` }}>
        <Img src={staticFile("brand/wordmark.png")} style={{ width: 560 }} />
      </div>
      <div style={{ position: "absolute", top: 420, width: 1080, textAlign: "center" }}>
        {["Ezberleme.", "Konuşarak öğren."].map((l, i) => {
          const sp = spring({ frame: t - 8 - i * 7, fps: FPS, config: { damping: 10, stiffness: 240 } });
          return (
            <div key={l} style={{ fontFamily: F.poster, fontSize: 118, lineHeight: 1.06, color: C.ink, transform: `scale(${sp})`, opacity: Math.min(1, sp * 2) }}>
              {i === 1 ? (
                <>
                  <Highlight p={prog(t, 18, 8)}>Konuşarak</Highlight> öğren.
                </>
              ) : (
                l
              )}
            </div>
          );
        })}
      </div>
      <Mivo poses={[{ at: 0, pose: "wave" }]} x={540} y={1560} h={820} enterAt={4} />
      <div style={{ position: "absolute", top: 1600 - bounce, width: 1080, display: "flex", justifyContent: "center" }}>
        <div style={{ background: C.sun, borderRadius: 999, padding: "20px 56px 26px", fontFamily: F.poster, fontSize: 76, color: C.ink, transform: `scale(${pill})`, ...sticker(1, C.ink, 7) }}>
          Google Play'de ücretsiz
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ sound
type Cue = [number, string, number];
const CUES: Cue[] = [
  ...[2, 6, 10, 14, 18, 22].map((at): Cue => [at, "tick", 0.35]),
  [26, "pop_high", 0.5],
  [34, "whoosh_short", 0.3],
  [41, "whoosh_short", 0.3],
  [46, "zip", 0.35],
  [52, "crack", 0.7],
  [62, "whoosh_down", 0.45],
  [T.old, "pop_low", 0.4],
  ...T.cards.flatMap((at, i): Cue[] => {
    const c: Cue[] = [
      [at, "whoosh", 0.45],
      [at + 2, "pop", 0.35],
      [at + 15, "zip", 0.75],
      [at + 15, "hit", 0.3],
      [at + 26, "swipe", 0.4],
    ];
    if (i === 0) c.push([at + 6, "flip", 0.6]);
    if (i === 1) c.push([at + 8, "key1", 0.6], [at + 9, "ding_low", 0.35]);
    if (i === 2) c.push(...[0, 1, 2, 3].map((k): Cue => [at + 2 + k * 3, `clack${k}`, 0.5]));
    if (i === 3) c.push([at, "vibrate", 0.45], [at + 2, "notify", 0.3]);
    return c;
  }),
  [T.verdict, "whoosh_down", 0.5],
  [T.verdict + 2, "hit", 0.8],
  [T.verdict + 17, "hit", 0.9],
  [T.cafe, "whoosh", 0.4],
  ...[0, 3, 6, 9, 12, 15].map((k): Cue => [T.cafe + 8 + k * 3, k % 2 ? "key2" : "key1", 0.35]),
  [T.cafe + 34, "pop_low", 0.4],
  [T.cafe + 46, "pop_high", 0.25],
  [T.cafe + 54, "pop_high", 0.25],
  [T.freeze, "freeze", 0.85],
  [T.freeze + 4, "pop", 0.4],
  [T.freeze + 14, "pop", 0.45],
  [T.crack, "crack", 0.8],
  [T.app, "shatter", 0.75],
  [T.app + 2, "pop_low", 0.5],
  ...T.screens.flatMap((at, i): Cue[] => [
    [at - 3, "whoosh_short", 0.4],
    [at, i === 0 ? "whoosh_big" : "shutter", 0.55],
    [at + 3, "pop_high", 0.35],
  ]),
  [T.screens[1] + 8, "pop", 0.4],
  [T.screens[1] + 16, "zip", 0.5],
  [T.screens[1] + 22, "ding", 0.4],
  [T.end, "tada", 0.6],
  [T.end + 4, "confetti", 0.5],
  [T.end + 24, "pop", 0.45],
];

const Sound: React.FC = () => (
  <>
    <Audio src={staticFile("audio/music-ad.wav")} volume={0.55} />
    {CUES.map(([at, s, v], i) => (
      <Sequence key={i} from={at} durationInFrames={75} layout="none">
        <Audio src={staticFile(`audio/sfx/${s}.wav`)} volume={v} />
      </Sequence>
    ))}
  </>
);

export const AdMethod: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <Sequence from={T.hook} durationInFrames={T.old}>
      <Hook />
    </Sequence>
    <Sequence from={T.old} durationInFrames={T.cafe - T.old}>
      <OldMethods />
    </Sequence>
    <Sequence from={T.cafe} durationInFrames={T.app - T.cafe}>
      <Cafe />
    </Sequence>
    <Sequence from={T.app} durationInFrames={T.end - T.app}>
      <App />
    </Sequence>
    <Sequence from={T.end} durationInFrames={AD_FRAMES - T.end}>
      <End />
    </Sequence>
    <Sound />
  </AbsoluteFill>
);
