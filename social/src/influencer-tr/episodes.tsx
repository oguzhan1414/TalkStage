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
