// A Day with Mivo · video 01 · "07:00 · Wake up" (silent cut: effects only;
// the voice-over is added later and the captions then follow its timing).
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { C } from "../lib/theme";
import { Bubbles, Burst, Caption, ClockTag, CupIcon, Hook, NextCard, Notification, QuestionCard, RingLines, Shot, VocabTag } from "./kit";

const DIR = "series/a-day-with-mivo/video-01";
export const V01_FRAMES = 1050;

const img = (k: string) => `${DIR}/${k}.webp`;

// [from, to] are absolute frames; shots overlap a little for the transitions.
export const Video01: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    {/* 1 · alarm, asleep */}
    <Sequence from={0} durationInFrames={108}>
      <Shot
        src={img("asleep")}
        dur={108}
        kb={[1.12, 1.05, 0.62, 0.66]}
        shake={(f) => (f < 96 && f % 50 < 46 ? { x: Math.sin(f * 2.9) * 3, y: Math.cos(f * 3.7) * 2 } : { x: 0, y: 0 })}
      >
        <RingLines x={0.71} y={0.672} at={0} until={96} size={70} />
        <VocabTag x={0.71} y={0.672} at={44} text="alarm clock" dx={-140} dy={-230} color="sky" />
      </Shot>
    </Sequence>

    {/* 2 · stretch and yawn */}
    <Sequence from={100} durationInFrames={136}>
      <Shot src={img("stretch")} dur={136} enter="pop" kb={[1.04, 1.12, 0.38, 0.56]}>
        <VocabTag x={0.38} y={0.574} at={16} until={68} text="yawn" dx={240} dy={-150} color="bubble" />
        <VocabTag x={0.38} y={0.5} at={80} text="wake up" dx={250} dy={-260} color="sun" />
      </Shot>
    </Sequence>

    {/* 3 · get up */}
    <Sequence from={228} durationInFrames={90}>
      <Shot src={img("getup")} dur={90} enter="drop" exitWhip kb={[1.06, 1.02, 0.45, 0.6]}>
        <VocabTag x={0.67} y={0.49} at={16} text="get up" dx={60} dy={-230} color="mint" />
      </Shot>
    </Sequence>

    {/* 4 · wash hands */}
    <Sequence from={309} durationInFrames={143}>
      <Shot src={img("wash")} dur={143} enter="whip" exitWhip kb={[1.0, 1.1, 0.37, 0.6]}>
        <Bubbles x={0.37} y={0.6} at={12} until={140} />
        <VocabTag x={0.37} y={0.63} at={27} until={84} text="wash my hands" dx={250} dy={-300} color="sky" />
        <VocabTag x={0.66} y={0.58} at={90} text="soap" dx={20} dy={-250} color="bubble" />
      </Shot>
    </Sequence>

    {/* 5 · brush teeth: the foam joke */}
    <Sequence from={443} durationInFrames={221}>
      <Shot
        src={img("brush")}
        dur={221}
        enter="whip"
        kb={[1.04, 1.14, 0.48, 0.5]}
        shake={(f) => (f > 8 && f < 100 ? { x: Math.sin(f * 1.45) * 7, y: Math.sin(f * 2.9) * 2, r: Math.sin(f * 1.45) * 0.6 } : { x: 0, y: 0 })}
      >
        <Burst x={0.51} y={0.5} at={102} count={18} />
        <VocabTag x={0.51} y={0.5} at={131} text="brush my teeth" dx={260} dy={200} color="mint" />
      </Shot>
    </Sequence>

    {/* 6 · mirror: tired */}
    <Sequence from={660} durationInFrames={132}>
      <Shot src={img("mirror")} dur={132} enter="pop" kb={[1.0, 1.42, 0.48, 0.24]}>
        <VocabTag x={0.62} y={0.17} at={16} until={56} text="mirror" dx={120} dy={-90} color="sky" />
        <VocabTag x={0.46} y={0.255} at={62} text="tired" dx={300} dy={250} color="lilac" />
      </Shot>
    </Sequence>

    {/* 7 · question to the viewer */}
    <Sequence from={788} durationInFrames={164}>
      <Shot src={img("talk")} dur={164} enter="pop" kb={[1.0, 1.06, 0.5, 0.45]} />
    </Sequence>

    {/* 8 · the phone buzzes: open loop */}
    <Sequence from={948} durationInFrames={102}>
      <Shot
        src={img("phone")}
        dur={102}
        enter="drop"
        kb={[1.02, 1.08, 0.6, 0.5]}
        shake={(f) => (f > 4 && f < 44 ? { x: Math.sin(f * 6) * 5, y: 0 } : { x: 0, y: 0 })}
      >
        <RingLines x={0.7} y={0.54} at={4} until={46} size={110} />
      </Shot>
    </Sequence>

    {/* overlays in absolute time */}
    <ClockTag time="07:00" label="Wake up" />
    <Hook lines={["What do you say", "first in the morning?"]} at={6} until={96} mark="morning" />
    <Caption text="Good morning!" at={116} until={168} />
    <Caption text="I wake up at seven." at={172} until={226} />
    <Caption text="I get up." at={236} until={306} />
    <Caption text="I wash my hands." at={324} until={442} />
    <Caption text="I bwush my teef…" at={462} until={538} wobbly />
    <Caption text="I brush my teeth." at={566} until={652} />
    <Caption text="I look… tired." at={680} until={784} pace={10} />
    <QuestionCard question={"What time do\nyou wake up?"} prompt="Write in English!" at={800} until={946} />
    <Notification from="Rosa" text="Breakfast?" at={968} icon={<CupIcon />} />
    <NextCard text="Next · 08:00 Breakfast" at={1000} />

    <Sfx />
  </AbsoluteFill>
);

type Cue = [number, string, number];
const CUES: Cue[] = [
  [0, "alarm", 0.6],
  [50, "alarm", 0.55],
  [6, "pop_high", 0.3],
  [15, "pop_high", 0.3],
  [44, "pop", 0.4],
  [100, "duvet", 0.5],
  [104, "slide_down", 0.4],
  [116, "pop_high", 0.35],
  [116, "tick", 0.4],
  [172, "tick", 0.4],
  [180, "pop", 0.45],
  [228, "land", 0.6],
  [236, "tick", 0.4],
  [244, "pop", 0.45],
  [300, "whoosh_short", 0.5],
  [312, "water", 0.45],
  [355, "water", 0.4],
  [400, "water", 0.35],
  [322, "bubbles", 0.4],
  [372, "bubbles", 0.35],
  [324, "tick", 0.4],
  [336, "pop", 0.45],
  [399, "pop", 0.4],
  [434, "whoosh_short", 0.5],
  [452, "scrub", 0.6],
  [498, "scrub", 0.6],
  [462, "tick", 0.4],
  [545, "spit", 0.7],
  [548, "bubbles", 0.3],
  [566, "ding", 0.45],
  [566, "tick", 0.35],
  [574, "pop", 0.45],
  [660, "squeak", 0.45],
  [676, "pop", 0.35],
  [680, "tick", 0.4],
  [704, "slide_down", 0.35],
  [722, "pop", 0.45],
  [788, "pop_low", 0.5],
  [800, "pop", 0.45],
  [814, "swipe", 0.35],
  [830, "pop_high", 0.4],
  [948, "land", 0.4],
  [952, "vibrate", 0.6],
  [968, "notify", 0.6],
  [996, "whoosh", 0.45],
  [1002, "pop", 0.45],
];

const Sfx: React.FC = () => (
  <>
    {CUES.map(([at, sfx, vol], i) => (
      <Sequence key={i} from={at} durationInFrames={70} layout="none">
        <Audio src={staticFile(`audio/sfx/${sfx}.wav`)} volume={vol} />
      </Sequence>
    ))}
  </>
);
