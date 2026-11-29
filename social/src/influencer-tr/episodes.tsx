// Zeynep episodes after day 1 (template v2). One object per day: the user's
// real recording cut into labelled parts, the day's words, and that day's
// Zeynep clips (outfit changes every ~3 days, hair/details change daily).
import React from "react";
import { Episode, ZeynepGun } from "./ZeynepGun";
import { DAY1 } from "./ZeynepGun";

// Day 2 · bölüm 2 "Yeni yüzler" (He/She is · We/They are). Recording 23:36–23:40.
// Outfit: beige hoodie (days 1–3), today with the hood up and hair out at the sides.
// Skipped: the mic "Tam duyamadım" retry (~3:29) and the end card's streak line
// ("1 günlük seri", contradicts day 2).
export const DAY2: Episode = {
  day: 2,
  level: "A1",
  time: "23:36",
  rec: { src: "influencer-tr/gun02-ders.mp4", w: 720, h: 1616, statusBar: 62, bg: "#FAF7F0" },
  parts: [
    { from: 0.4, to: 2.6, label: "bölüm 2 · yeni yüzler", view: { kind: "phone" }, labelAt: [540, 300, -3] },
    { from: 3.0, to: 33.0, rate: 12, label: "kelimeler", labelAt: [330, 250, 4] },
    {
      from: 84.9,
      to: 86.0,
      rate: 0.6, // the note is only on screen ~1 s: slow it down, it's a still screen anyway
      label: "mivo'nun notu: is / are",
      view: { kind: "zoom", x: 360, y: 600, s: 1.35 },
      labelAt: [540, 215, -2],
      marks: [{ type: "underline", x: 90, y: 520, w: 390, at: 16 }],
    },
    {
      from: 152.6,
      to: 160.6,
      rate: 2.5,
      label: "bebek aç → ?",
      labelAt: [720, 240, -4],
      marks: [{ type: "circle", x: 40, y: 955, w: 630, h: 160, at: 78 }],
      note: { text: "the'yi unuttum :)", at: 82, x: 560, y: 1700, rot: 4 },
    },
    { from: 167.9, to: 170.6, label: "hikâye: leo & rosa", view: { kind: "zoom", x: 360, y: 330, s: 1.25 }, labelAt: [540, 1720, 3] },
    {
      from: 216.2,
      to: 222.6,
      rate: 2,
      label: "sesli: we are happy",
      labelAt: [330, 240, 4],
      marks: [{ type: "check", x: 560, y: 540, at: 88, size: 80 }],
    },
    { from: 223.0, to: 224.6, label: "bölüm 2 tamamlandı!", labelAt: [540, 230, -3], marks: [{ type: "stars", x: 360, y: 760, at: 22 }] },
  ],
  words: ["man = adam", "woman = kadın", "boy = erkek çocuk", "girl = kız çocuk", "baby = bebek", "The baby is hungry."],
  prevWords: DAY1.words,
  notebook: "a",
  todo: ["kelimeler", "is / are", "hikâye", "sesli tekrar"],
  minutes: 4,
  opener: "influencer-tr/gun02-open.mp4",
  closer: "influencer-tr/gun02-close.mp4",
  tracker: true,
  // Flow clip from day 1's sheet: her hand (hoodie sleeve) draws today's X. Next day starts from its last frame.
  trackerClip: { src: "influencer-tr/gun02-cizelge.mp4", from: 0.3, to: 3.8, rate: 1.25 },
};

export const ZeynepGun02: React.FC = () => <ZeynepGun ep={DAY2} />;

// Day 3 · Kelime Durağı "Sayılar ve ülkeler" (19 words, 22/23). Recording 01:35–01:38.
// New look: grey oversized sweatshirt, hair down with a claw clip, light makeup;
// studying in bed tonight (new angles), timestamp on the rainy window.
// Skipped: the home screen with the streak (shows 2, contradicts day 3) and the notification shade.
export const DAY3: Episode = {
  day: 3,
  level: "A1",
  time: "01:35",
  rec: { src: "influencer-tr/gun03-ders.mp4", w: 720, h: 1616, statusBar: 62, bg: "#FAF7F0" },
  parts: [
    { from: 0.3, to: 1.9, label: "kelime durağı: sayılar & ülkeler", view: { kind: "phone" }, labelAt: [540, 1640, -3] },
    { from: 2.0, to: 8.6, rate: 3, label: "one, two, three…", labelAt: [330, 250, 4] },
    { from: 31.0, to: 37.6, rate: 3, label: "…ten", view: { kind: "zoom", x: 360, y: 560, s: 1.2 }, labelAt: [760, 240, -5] },
    { from: 69.8, to: 74.2, rate: 2, label: "ülkeler", labelAt: [330, 250, 3] },
    {
      from: 122.6,
      to: 129.8,
      rate: 2.5,
      label: "dinle & eşleştir",
      view: { kind: "phone" },
      labelAt: [540, 1500, -4],
      note: { text: "sesleri karıştırdım :)", at: 40, x: 560, y: 1700, rot: 4 },
    },
    {
      from: 136.4,
      to: 139.6,
      label: "19 kelime!",
      labelAt: [540, 1640, -3],
      marks: [
        { type: "circle", x: 60, y: 885, w: 300, h: 135, at: 46 },
        { type: "stars", x: 360, y: 330, at: 10 },
      ],
    },
  ],
  words: ["one … ten = bir … on", "Spain = İspanya", "England = İngiltere", "Italy = İtalya", "Brazil = Brezilya", "English = İngilizce"],
  notebook: "c",
  todo: ["sayılar", "ülkeler", "dinle & eşleştir", "22/23"],
  minutes: 3,
  opener: "influencer-tr/gun03-open.mp4",
  closer: "influencer-tr/gun03-close.mp4",
  closerFrom: 1.9, // the lamp-off moment flickers the fairy lights: start after it
  closerRate: 0.62,
  tracker: true,
  trackerClip: { src: "influencer-tr/gun03-cizelge.mp4", from: 0.3, to: 3.8, rate: 1.25 },
  timeShot: { src: "influencer-tr/lib/pencere.mp4", video: true },
  cardBg: "influencer-tr/gun03-bg.jpeg",
};

export const ZeynepGun03: React.FC = () => <ZeynepGun ep={DAY3} />;

// Day 4 · bölüm 3 "Soğuk bir gün" (negatives: I'm not / isn't / aren't), 22/25. Recording 01:39–01:42.
// Grey sweatshirt (days 3–5), hair in a loose low braid; on the floor cushion by the rainy window,
// seen over her shoulder (face never in frame). Both Zeynep shots from one camera position.
// App styles today: highlighter (A), "sen bilir misin?" freeze (B), sticky-note rule (E).
// Skipped: the "Geç kalmadın → I am late" mistake (kept the shorter "Hot" one) and the end card's
// streak line ("2 günlük seri").
export const DAY4: Episode = {
  day: 4,
  level: "A1",
  time: "01:39",
  rec: { src: "influencer-tr/gun04-ders.mp4", w: 720, h: 1616, statusBar: 62, bg: "#FAF7F0" },
  parts: [
    { from: 0.45, to: 1.35, rate: 0.6, label: "bölüm 3 · soğuk bir gün", view: { kind: "phone" }, labelAt: [540, 1640, -3] },
    { from: 2.5, to: 10.7, rate: 4, label: "hot · cold · sick", labelAt: [330, 250, 4] },
    {
      from: 10.9,
      to: 10.95,
      rate: 0.03, // freeze on the answer while the highlighter goes over it
      label: "sick = hasta",
      view: { kind: "zoom", x: 300, y: 1100, s: 1.6, instant: true },
      labelAt: [700, 300, -4],
      marks: [{ type: "highlight", x: 165, y: 1168, w: 235, h: 42, at: 8 }],
    },
    {
      from: 69.3,
      to: 69.35,
      rate: 0.022,
      label: "mivo'nun notu: not",
      view: { kind: "zoom", x: 360, y: 560, s: 1.15, instant: true },
      labelAt: [330, 1760, -3],
      sticky: { lines: ["am not → I'm not", "is not → isn't", "are not → aren't"], at: 14, x: 560, y: 1330, rot: 6 },
    },
    {
      from: 82.6,
      to: 82.65,
      rate: 0.03, // the question, frozen: the viewer gets a second to answer
      label: "sen bilir misin? 👇",
      view: { kind: "zoom", x: 360, y: 600, s: 1.3, instant: true },
      labelAt: [540, 1180, -3],
    },
    {
      from: 84.6,
      to: 85.9,
      label: "isn't ✓",
      view: { kind: "zoom", x: 360, y: 600, s: 1.3, instant: true },
      labelAt: [540, 1600, 3],
      marks: [{ type: "circle", x: 262, y: 718, w: 196, h: 100, at: 10 }],
    },
    {
      from: 194.8,
      to: 198.8,
      rate: 2,
      label: "hava sıcak değil → ?",
      labelAt: [540, 230, -4],
      marks: [{ type: "circle", x: 40, y: 955, w: 640, h: 140, at: 46 }],
      note: { text: "sadece \"hot\" yazdım :)", at: 50, x: 560, y: 1700, rot: 4 },
    },
    {
      from: 202.8,
      to: 204.6,
      label: "bölüm 3 tamamlandı!",
      view: { kind: "zoom", x: 300, y: 158, s: 1.8, instant: true }, // keeps the streak card (rec y > 1000) out of frame
      labelAt: [540, 1650, -3],
      marks: [
        { type: "circle", x: 230, y: 105, w: 140, h: 50, at: 14 },
        { type: "stars", x: 360, y: 650, at: 6 },
      ],
    },
  ],
  words: ["hot = sıcak", "cold = soğuk", "sick = hasta", "late = geç", "early = erken", "I'm not sick."],
  prevWords: DAY3.words,
  notebook: "c2",
  todo: ["kelimeler", "not / isn't / aren't", "pratik", "22/25"],
  minutes: 4,
  opener: "influencer-tr/gun04-open.mp4",
  closer: "influencer-tr/gun04-close.mp4",
  tracker: true,
  trackerClip: { src: "influencer-tr/gun04-cizelge.mp4", from: 0.3, to: 3.8, rate: 1.25 },
  cardBg: "influencer-tr/gun04-bg.jpeg",
};

export const ZeynepGun04: React.FC = () => <ZeynepGun ep={DAY4} />;

// Day 5 · bölüm 4 "İlk kartpostal" (Are you…? Yes, I am / No, I'm not), 19/25. Recording 02:12–02:16.
// New flow (user, 2026-11-29): she studies on her phone in the KITCHEN while the tea brews, walks down
// the hallway with her tea (phone-POV), switches the room light on, writes the words, draws the X.
// Grey sweatshirt (days 3–5), high ponytail. App styles today: 2×2 grid (C), underline + note, mistake circle.
// Skipped: the end card's stats row with the streak ("1 gün") and the notification shade.
export const DAY5: Episode = {
  day: 5,
  level: "A1",
  time: "02:12",
  rec: { src: "influencer-tr/gun05-ders.mp4", w: 720, h: 1616, statusBar: 62, bg: "#FAF7F0" },
  parts: [
    { from: 0.8, to: 2.8, label: "bölüm 4 · ilk kartpostal", view: { kind: "phone" }, labelAt: [540, 1640, -3] },
    {
      from: 8.0,
      to: 9.6,
      label: "friend · student · teacher · old",
      view: { kind: "grid", cells: [8.0, 11.6, 15.0, 21.2] },
      mute: true, // four word voices at once would be noise
      labelAt: [540, 960, -2],
    },
    {
      from: 147.5,
      to: 151.5,
      rate: 1.6,
      label: "oku ve yanıtla",
      view: { kind: "zoom", x: 360, y: 900, s: 1.2, instant: true },
      labelAt: [860, 1340, 4],
      marks: [{ type: "underline", x: 140, y: 800, w: 380, at: 8 }],
      note: { text: "rosa: \"i'm old!\" :)", at: 14, x: 700, y: 1720, rot: 4 },
    },
    {
      from: 173.0,
      to: 178.5,
      rate: 2,
      label: "öğretmen misin? → ?",
      labelAt: [540, 230, -4],
      marks: [{ type: "circle", x: 30, y: 1290, w: 650, h: 110, at: 62 }],
      note: { text: "yine \"a\"yı unuttum :)", at: 64, x: 560, y: 1760, rot: 3 },
    },
    {
      from: 217.6,
      to: 219.4,
      label: "bölüm 4 bitti!",
      view: { kind: "zoom", x: 360, y: 200, s: 1.8, instant: true }, // stats row (streak) stays out of frame
      labelAt: [300, 1200, -6],
      marks: [{ type: "stars", x: 360, y: 420, at: 6 }],
    },
  ],
  words: ["friend = arkadaş", "student = öğrenci", "teacher = öğretmen", "young = genç", "old = yaşlı", "Are you a teacher?"],
  prevWords: DAY4.words,
  notebook: "c2",
  todo: ["kelimeler", "are you…?", "oku ve yanıtla", "19/25"],
  minutes: 4,
  opener: "influencer-tr/gun05-mutfak.mp4",
  walk: [
    { src: "influencer-tr/gun05-koridor.mp4", from: 0, to: 3.9, sound: true }, // phone-POV walk with the tea (footsteps)
    { src: "influencer-tr/gun05-isik.mp4", from: 0.48, to: 2.64, sound: true }, // the room light goes on (~1 s, switch click)
  ],
  tracker: true,
  // Flow clips are 24 fps: all four were re-timed 1.25x to exactly 30 fps (one source frame per frame, no judder)
  trackerClip: { src: "influencer-tr/gun05-cizelge.mp4", from: 0.24, to: 3.92 },
  timeShot: { src: "influencer-tr/gun05-caydanlik.jpeg" },
  cardBg: "influencer-tr/gun05-bg.jpeg",
};

export const ZeynepGun05: React.FC = () => <ZeynepGun ep={DAY5} />;
