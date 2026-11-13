// Ad 4 "Sıra sende" (9:16, 18 s, Turkish on-screen text, works muted).
// POV at a café abroad: the barista asks, a 3-second countdown, two answers
// (blunt vs natural). Real life gives you no time, so rehearse the moment
// with Mivo first: real scene list, voice practice, mistake notebook.
// Cuts on the 120 BPM grid (audio-src/make_music_ad.py "turn").
import React from "react";
import { AbsoluteFill, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { clamp, easeInOut, Highlight, Phone, prog, Tick, Cross } from "../lib/parts";
import { C, F, sticker } from "../lib/theme";
import { AdSound, Chip, CountdownRing, Cue, EndCard, FPS, RED } from "./common";
import { Whip } from "./AdMistake";

export const T = { pov: 0, ask: 18, count: [60, 90, 120], timeUp: 150, truth: 210, app: 255, screens: [270, 320, 370], end: 420 };
export const TURN_FRAMES = 540;

const Cafe: React.FC = () => {
  const t = useCurrentFrame();
  const q = "Hi! What can I get you?";
  const chars = Math.floor(interpolate(t, [T.ask, T.ask + 22], [0, q.length], clamp));
  const counting = t >= T.count[0] && t < T.timeUp;
  const n = t < T.count[1] ? 3 : t < T.count[2] ? 2 : 1;
  const ringP = interpolate(t, [T.count[0], T.timeUp], [0, 1], clamp);
  const ringIn = spring({ frame: t - T.count[0] + 2, fps: FPS, config: { damping: 9, stiffness: 240 } });
  const beat = 1 + Math.max(0, Math.sin(((t - T.count[0]) / 30) * Math.PI * 2)) * 0.07;
  const up = t >= T.timeUp;
  const upSp = spring({ frame: t - T.timeUp, fps: FPS, config: { damping: 8, stiffness: 300 } });
  const shake = up && t < T.timeUp + 8 ? Math.sin(t * 3) * 14 : 0;
  const truthP = prog(t, T.truth, 10, easeInOut);
  const opts = [
    { text: "I want coffee.", ok: false, note: "Emir gibi, kaba duruyor" },
    { text: "Can I get a coffee, please?", ok: true, note: "Kibar ve doğal" },
  ];
  return (
    <Whip dur={T.app - T.pov} enter={false}>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shake}px)` }}>
        <div style={{ position: "absolute", top: 170, width: 1080, display: "flex", justifyContent: "center" }}>
          <Chip scale={spring({ frame: t - 2, fps: FPS, config: { damping: 10, stiffness: 240 } })} size={50}>
            POV: Yurtdışında bir kafedesin.
          </Chip>
        </div>
        <div style={{ position: "absolute", top: 290, width: 1080, display: "flex", justifyContent: "center", transform: `scale(${spring({ frame: t - 4, fps: FPS, config: { damping: 11, stiffness: 180 } })})` }}>
          <div style={{ width: 420, height: 420, borderRadius: "50%", overflow: "hidden", border: `8px solid ${C.ink}`, background: C.bubble }}>
            <Img src={staticFile("cast/rosa.webp")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        </div>
        <div style={{ position: "absolute", top: 760, width: 1080, display: "flex", justifyContent: "center", opacity: chars > 0 ? 1 : 0 }}>
          <div style={{ background: C.white, borderRadius: 40, padding: "24px 44px 30px", fontFamily: F.poster, fontSize: 84, color: C.ink, ...sticker(1, C.ink, 6) }}>
            {q.slice(0, chars)}
            <span style={{ opacity: 0 }}>{q.slice(chars)}</span>
          </div>
        </div>
        {/* countdown, then "time's up" */}
        {t >= T.count[0] - 2 ? (
          <div style={{ position: "absolute", top: 960, width: 1080, height: 280, display: "flex", alignItems: "center", justifyContent: "center", gap: 36 }}>
            {counting ? (
              <>
                <div style={{ fontFamily: F.poster, fontSize: 116, color: C.ink }}>Sıra sende!</div>
                <div style={{ transform: `scale(${ringIn * beat})` }}>
                  <CountdownRing n={n} p={ringP} size={250} />
                </div>
              </>
            ) : up ? (
              <div style={{ fontFamily: F.poster, fontSize: 150, color: RED, transform: `scale(${2 - upSp}) rotate(-3deg)`, opacity: Math.min(1, upSp * 2) }}>Süre doldu!</div>
            ) : null}
          </div>
        ) : null}
        {/* the two answers */}
        <div style={{ position: "absolute", top: 1290, left: 60, right: 60, display: "flex", flexDirection: "column", gap: 40 }}>
          {opts.map((o, i) => {
            const sp = spring({ frame: t - (T.count[0] + 6 + i * 8), fps: FPS, config: { damping: 11, stiffness: 220 } });
            if (t < T.count[0] + 6 + i * 8) return <div key={i} style={{ height: 150 }} />;
            const judged = up;
            const bg = judged ? (o.ok ? "#DDF8EA" : "#FFE1E1") : C.white;
            return (
              <div key={i} style={{ position: "relative", transform: `translateX(${(1 - sp) * (i ? 1100 : -1100)}px)` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 24, background: bg, borderRadius: 34, padding: "22px 30px", ...sticker(1, C.ink, 6) }}>
                  <div style={{ width: 70, height: 70, borderRadius: "50%", background: C.ink, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F.poster, fontSize: 46, flexShrink: 0 }}>{i ? "B" : "A"}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: F.poster, fontSize: 74, color: C.ink, lineHeight: 1.1 }}>{o.text}</div>
                    {judged ? <div style={{ fontFamily: F.body, fontWeight: 800, fontSize: 46, color: o.ok ? "#18A35E" : RED, opacity: prog(t, T.timeUp + 10 + i * 6, 6) }}>{o.note}</div> : null}
                  </div>
                  {judged && t >= T.timeUp + 8 + i * 6 ? (
                    <div style={{ transform: `scale(${spring({ frame: t - T.timeUp - 8 - i * 6, fps: FPS, config: { damping: 8 } })})` }}>{o.ok ? <Tick size={84} /> : <Cross size={84} />}</div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* the point: real life gives you no time */}
      {truthP > 0 ? (
        <AbsoluteFill style={{ background: C.ink, transform: `translateY(${(1 - truthP) * 1920}px)` }}>
          <div style={{ position: "absolute", top: 720, width: 1080, textAlign: "center" }}>
            {["Gerçek hayatta", "3 saniyen bile yok."].map((l, i) => {
              const sp = spring({ frame: t - T.truth - 6 - i * 8, fps: FPS, config: { damping: 10, stiffness: 240 } });
              return (
                <div key={l} style={{ fontFamily: F.poster, fontSize: 124, lineHeight: 1.08, color: C.white, transform: `scale(${sp})`, opacity: Math.min(1, sp * 2) }}>
                  {i ? (
                    <>
                      <Highlight p={prog(t, T.truth + 20, 8)} color={C.flame}>
                        3 saniyen
                      </Highlight>{" "}
                      bile yok.
                    </>
                  ) : (
                    l
                  )}
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      ) : null}
    </Whip>
  );
};

const SCREENS = [
  { src: "screens/tr/scenes.webp", label: "Kafe, havalimanı, market… gerçek sahneler", bg: C.sun },
  { src: "screens/tr/mk-talk.webp", label: "Mivo ile sesli prova", bg: C.sky },
  { src: "screens/tr/mk-mistakes.webp", label: "Takıldığın yeri gösterir", bg: C.mint },
];

const App: React.FC = () => {
  const t = useCurrentFrame();
  const rel = T.screens.map((s) => s - T.app);
  const idx = Math.max(0, rel.findLastIndex((s) => t >= s));
  const titleIn = spring({ frame: t, fps: FPS, config: { damping: 10, stiffness: 220 } });
  const titleUp = prog(t, rel[0] - 4, 10, easeInOut);
  const phoneIn = spring({ frame: t - (rel[0] - 4), fps: FPS, config: { damping: 12, stiffness: 150 } });
  const labelSp = spring({ frame: t - rel[idx] - 3, fps: FPS, config: { damping: 10, stiffness: 260 } });
  const flash = idx > 0 ? 1 - prog(t, rel[idx], 4) : 0;
  const micRings = idx === 1;
  return (
    <AbsoluteFill style={{ background: t < rel[0] ? C.cream : SCREENS[idx].bg }}>
      <div style={{ position: "absolute", top: interpolate(titleUp, [0, 1], [660, 165]), width: 1080, textAlign: "center", transform: `scale(${interpolate(titleUp, [0, 1], [1, 0.56]) * titleIn})`, transformOrigin: "50% 0" }}>
        <div style={{ fontFamily: F.poster, fontSize: 104, color: C.ink, lineHeight: 1.05 }}>Spekvia'da bu anı</div>
        <div style={{ fontFamily: F.poster, fontSize: 104, color: C.ink, lineHeight: 1.05 }}>
          önce <Highlight p={prog(t, 6, 8)}>prova et.</Highlight>
        </div>
      </div>
      {t >= rel[0] - 4 ? (
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - phoneIn) * 1200}px)` }}>
          <Phone screens={rel.map((at, i) => ({ at, src: SCREENS[i].src }))} x={540} y={1045} w={520} rotate={idx % 2 ? 2 : -2} />
          {micRings ? (
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
              {[0, 1, 2].map((k) => {
                const p = ((t - rel[1] + k * 10) % 30) / 30;
                return <circle key={k} cx={540} cy={1455} r={60 + p * 120} fill="none" stroke={C.violet} strokeWidth={8} opacity={1 - p} />;
              })}
            </svg>
          ) : null}
          <div style={{ position: "absolute", top: 1670, width: 1080, display: "flex", justifyContent: "center" }}>
            <div style={{ background: C.ink, color: C.white, borderRadius: 999, padding: "18px 44px 22px", fontFamily: F.poster, fontSize: 60, transform: `scale(${labelSp}) rotate(-1.5deg)`, maxWidth: 1000, textAlign: "center" }}>{SCREENS[idx].label}</div>
          </div>
        </div>
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{ background: C.white, opacity: flash * 0.7 }} /> : null}
    </AbsoluteFill>
  );
};

const CUES: Cue[] = [
  [2, "pop_low", 0.45],
  [4, "pop", 0.4],
  ...Array.from({ length: 8 }, (_, k): Cue => [T.ask + k * 3, k % 2 ? "key2" : "key1", 0.35]),
  ...T.count.map((at): Cue => [at, "tick", 0.65]),
  [T.count[0], "pop_high", 0.4],
  [T.count[0] + 6, "whoosh_short", 0.35],
  [T.count[0] + 14, "whoosh_short", 0.35],
  [T.timeUp, "hit", 0.8],
  [T.timeUp, "crack", 0.4],
  [T.timeUp + 8, "pop_low", 0.4],
  [T.timeUp + 14, "ding", 0.45],
  [T.truth, "whoosh_big", 0.5],
  [T.truth + 6, "pop", 0.4],
  [T.truth + 14, "pop", 0.45],
  [T.truth + 20, "zip", 0.35],
  [T.app - 6, "whoosh", 0.45],
  [T.app, "pop_low", 0.45],
  [T.screens[0], "whoosh_big", 0.45],
  ...T.screens.slice(1).flatMap((at): Cue[] => [
    [at, "shutter", 0.5],
    [at + 3, "pop_high", 0.35],
  ]),
  [T.end, "tada", 0.6],
  [T.end + 4, "confetti", 0.5],
  [T.end + 24, "pop", 0.45],
];

export const AdTurn: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <Sequence from={T.pov} durationInFrames={T.app - T.pov}>
      <Cafe />
    </Sequence>
    <Sequence from={T.app} durationInFrames={T.end - T.app}>
      <App />
    </Sequence>
    <Sequence from={T.end} durationInFrames={TURN_FRAMES - T.end}>
      <EndCard line1="Önce prova et." mark="Rahatça" rest="konuş." pose="success" />
    </Sequence>
    <AdSound music="music-ad-turn.wav" cues={CUES} />
  </AbsoluteFill>
);
