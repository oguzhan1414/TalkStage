export type Lang = "tr" | "en";

type Beat = { word: string; swap?: [number, number]; note: string; screen: string };

export type Copy = {
  hookA: string;
  hookB: string;
  fixNote: string;
  youSaid: string;
  better: string;
  cardMeta: string;
  beats: Beat[];
  flashes: string[];
  stepsPre: string;
  stepsKey: string;
  taglinePre: string;
  taglineKey: string;
  taglinePost: string;
  cta: string;
  soon: string;
};

// Poster strings are written in capitals already: CSS uppercase would turn
// Turkish i into I instead of İ.
export const COPY: Record<Lang, Copy> = {
  tr: {
    hookA: "Kafanda hazır.",
    hookB: "Ağzından çıkmıyor.",
    fixNote: "Mivo anında düzeltir.",
    youSaid: "Sen dedin",
    better: "Böyle doğru",
    cardMeta: "Konuşma · Bugün",
    beats: [
      { word: "DİNLE.", note: "Hikâyeler ve gerçek sahneler", screen: "screens/tr/mk-today.webp" },
      { word: "KONUŞ.", note: "Mivo ile sesli pratik", screen: "screens/tr/mk-talk.webp" },
      { word: "DÜZELT.", swap: [3, 4], note: "Her hata defterine düşer", screen: "screens/tr/mk-mistakes.webp" },
      { word: "TEKRAR.", note: "Günde birkaç dakika", screen: "screens/tr/mk-words.webp" },
    ],
    flashes: ["screens/tr/scenes.webp", "screens/tr/rooms.webp", "screens/tr/pronounce.webp", "screens/tr/library.webp", "screens/tr/talk.webp", "screens/tr/today.webp"],
    stepsPre: "HER HATA BİR",
    stepsKey: "BASAMAK.",
    taglinePre: "İNGİLİZCEYİ",
    taglineKey: "KONUŞARAK",
    taglinePost: "ÖĞREN.",
    cta: "Google Play'de ücretsiz",
    soon: "App Store · yakında",
  },
  en: {
    hookA: "It's ready in your head.",
    hookB: "It just won't come out.",
    fixNote: "Mivo fixes it on the spot.",
    youSaid: "You said",
    better: "Say it like this",
    cardMeta: "Speaking · Today",
    beats: [
      { word: "LISTEN.", note: "Stories and real-life scenes", screen: "screens/en/mk-today.webp" },
      { word: "SPEAK.", note: "Voice practice with Mivo", screen: "screens/en/mk-talk.webp" },
      { word: "FIX.", swap: [1, 2], note: "Every mistake saved for review", screen: "screens/en/mk-mistakes.webp" },
      { word: "AGAIN.", note: "A few minutes a day", screen: "screens/en/mk-words.webp" },
    ],
    flashes: ["screens/en/mk-talk.webp", "screens/en/mk-words.webp", "screens/en/mk-today.webp", "screens/en/mk-mistakes.webp", "screens/en/mk-today.webp", "screens/en/mk-talk.webp"],
    stepsPre: "EVERY MISTAKE IS A",
    stepsKey: "STEP.",
    taglinePre: "LEARN ENGLISH",
    taglineKey: "BY SPEAKING.",
    taglinePost: "",
    cta: "Free on Google Play",
    soon: "App Store · coming soon",
  },
};

// Learner mistakes that become the staircase (wrong → right). Kept in English
// in every language: they are the English the learner says.
export const MISTAKES: [string, string][] = [
  ["I am agree", "I agree"],
  ["She go", "She goes"],
  ["He don't", "He doesn't"],
  ["I am boring", "I'm bored"],
  ["Say me", "Tell me"],
  ["I have 20 years", "I'm 20"],
];
export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
