import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { COPY, Lang } from "../lib/copy";
import { Ending, ENDING_FRAMES } from "./scenes/Ending";
import { Opening, OPENING_FRAMES } from "./scenes/Opening";
import { Rhythm, RHYTHM_FRAMES } from "./scenes/Rhythm";
import { Steps, STEPS_FRAMES } from "./scenes/Steps";
import { Soundtrack } from "./Soundtrack";

export type PromoProps = { lang: Lang };

const SCENES = [
  { C: Opening, len: OPENING_FRAMES },
  { C: Rhythm, len: RHYTHM_FRAMES },
  { C: Steps, len: STEPS_FRAMES },
  { C: Ending, len: ENDING_FRAMES },
];

export const PROMO_FRAMES = SCENES.reduce((n, s) => n + s.len, 0);

export const Promo: React.FC<PromoProps> = ({ lang }) => {
  const copy = COPY[lang];
  let from = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF7E6" }}>
      {SCENES.map(({ C, len }, i) => {
        const seq = (
          <Sequence key={i} from={from} durationInFrames={len} premountFor={30}>
            <C copy={copy} />
          </Sequence>
        );
        from += len;
        return seq;
      })}
      <Soundtrack lang={lang} />
    </AbsoluteFill>
  );
};
