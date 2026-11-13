import React from "react";
import { Audio, Sequence, interpolate, staticFile } from "remotion";
import { Lang } from "../lib/copy";
import { OPENING_FRAMES } from "./scenes/Opening";
import { BEAT, RHYTHM_FRAMES } from "./scenes/Rhythm";
import { STEPS_FRAMES } from "./scenes/Steps";

// Scene starts (absolute frames). The music (audio-src/make_music.py) is
// composed against the same numbers.
const R = OPENING_FRAMES; // 260
const S = R + RHYTHM_FRAMES; // 620
const E = S + STEPS_FRAMES; // 786

type Cue = [frame: number, sfx: string, volume: number];

// Every cue sits on the frame of the animation it belongs to (see the scene
// timing tables in scenes/*.tsx).
const CUES: Cue[] = [
  // hook: the stutter is typed, then freezes and cracks
  [6, "key1", 0.55],
  [20, "key2", 0.55],
  [24, "key1", 0.5],
  [32, "key2", 0.45],
  [42, "key1", 0.55],
  [50, "key2", 0.6],
  [14, "swipe", 0.2],
  [44, "swipe", 0.2],
  [64, "freeze", 0.85],
  [74, "crack", 0.9],
  // Mivo lands, the ice shatters, the fix
  [102, "whoosh", 0.6],
  [116, "land", 0.75],
  [120, "shatter", 0.8],
  [132, "zip", 0.45],
  [150, "swipe", 0.65],
  [166, "pop", 0.6],
  [172, "ding", 0.5],
  [182, "swipe", 0.55],
  [190, "whoosh_short", 0.45],
  [236, "whoosh_big", 0.75],
  // rhythm: one impact per beat, Mivo enters, letters pop, shutter flashes
  ...[0, 1, 2, 3].flatMap((b): Cue[] => {
    const s = R + b * BEAT;
    const cues: Cue[] = [
      [s, "hit", 0.85],
      [s + 3, "whoosh_short", 0.35],
      [s + 2, "pop_high", 0.28],
      [s + 6, "pop_high", 0.24],
      [s + 10, "pop_high", 0.2],
    ];
    if (b < 3) cues.push([s + BEAT - 7, "shutter", 0.55], [s + BEAT - 4, "shutter", 0.5]);
    if (b === 2) cues.push([s + 30, "flip", 0.7], [s + 38, "ding_low", 0.45]);
    return cues;
  }),
  [R + RHYTHM_FRAMES - 10, "whoosh_down", 0.5],
  // steps: title, chips land, staircase, chips turn right, Mivo climbs
  [S + 6, "pop_low", 0.5],
  [S + 22, "swipe", 0.5],
  ...[0, 1, 2, 3, 4, 5].map((i): Cue => [S + 4 + i * 7 + 9, `clack${i}`, 0.7]),
  [S + 60, "whoosh", 0.45],
  ...[0, 1, 2, 3, 4, 5].map((i): Cue => [S + 80 + i * 2, "pop_high", 0.22]),
  [S + 92, "pop", 0.45],
  ...[0, 1, 2, 3, 4].map((k): Cue => [S + 100 + k * 8, `hop${k}`, 0.55]),
  [S + 140, "tada", 0.65],
  [S + 146, "whoosh_big", 0.6],
  // end card
  [E, "confetti", 0.7],
  [E + 4, "pop_low", 0.65],
  [E + 14, "pop", 0.4],
  [E + 19, "pop", 0.4],
  [E + 24, "pop", 0.4],
  [E + 26, "whoosh_short", 0.35],
  [E + 30, "swipe", 0.45],
  [E + 36, "pop_high", 0.55],
  [E + 40, "ding_low", 0.3],
  [E + 80, "hop2", 0.45],
];

const VO: { at: number; line: string }[] = [
  { at: 168, line: "fix" },
  { at: E + 16, line: "end" },
];
const VO_LEN = 92;

const SFX_GAIN = 0.85;
const MUSIC = 0.5;
const MUSIC_UNDER_VO = 0.2;

export const Soundtrack: React.FC<{ lang: Lang }> = ({ lang }) => {
  const musicVolume = (f: number) => {
    let v = MUSIC;
    for (const { at } of VO) {
      const d = interpolate(f, [at - 6, at, at + VO_LEN, at + VO_LEN + 10], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      v = Math.min(v, MUSIC - (MUSIC - MUSIC_UNDER_VO) * d);
    }
    return v;
  };
  return (
    <>
      <Audio src={staticFile("audio/music.wav")} volume={musicVolume} />
      {CUES.map(([at, sfx, vol], i) => (
        <Sequence key={`s${i}`} from={at} durationInFrames={60} layout="none">
          <Audio src={staticFile(`audio/sfx/${sfx}.wav`)} volume={vol * SFX_GAIN} />
        </Sequence>
      ))}
      {VO.map(({ at, line }) => (
        <Sequence key={line} from={at} durationInFrames={VO_LEN + 10} layout="none">
          <Audio src={staticFile(`audio/vo/${lang}-${line}.wav`)} volume={1} />
        </Sequence>
      ))}
    </>
  );
};
