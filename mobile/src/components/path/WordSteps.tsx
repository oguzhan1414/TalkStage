import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, Text, useWindowDimensions, View } from 'react-native';

import { wordImage } from '../../assets/wordImages';
import { gloss, type PathWord } from '../../data/path';
import { t } from '../../i18n';
import { haptics } from '../../lib/haptics';
import { mivoReact } from '../../lib/mivoBus';
import { usePathVoice, warmTexts } from '../../lib/pathVoice';
import { playSfx } from '../../lib/sfx';
import { spacing } from '../../theme/tokens';
import { FadeIn } from './anim';
import { LT } from './lessonTheme';
import { Choice, kitStyles, NextButton, shuffle, StepHead } from './StepKit';
import { WordCardDeck } from './WordCardDeck';

/** The word steps shared by reading lessons and word steps: meet the words (LearnStep), then pick each picture's word (PickStep). */

/* ---------------- ⭐1 Words ---------------- */

/** Meet the words one at a time: a big picture, the word read aloud, its meaning. Tap the picture to hear it again. */
export function LearnStep({ words, report, onDone }: { words: PathWord[]; report: (i: number, n: number) => void; onDone: () => void }) {
  const { say: pronounce } = usePathVoice();
  const { width, height } = useWindowDimensions();
  const [idx, setIdx] = useState(0);
  const w = words[idx];
  const img = wordImage(w.en);
  const size = Math.round(Math.min(width - spacing.md * 2, height * 0.36, 320));
  const last = idx + 1 >= words.length;

  useEffect(() => {
    report(idx, words.length);
    const id = setTimeout(() => pronounce(w.en).catch(() => {}), 120);
    warmTexts([words[idx + 1]?.en]);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  return (
    <>
      <FadeIn>
        <StepHead icon="sparkles" title={t("Yeni kelime")} sub={t("Resme bak, dinle ve içinden tekrar et.")} />
      </FadeIn>
      <WordCardDeck
        cardKey={idx}
        size={size}
        remaining={words.length - idx - 1}
        onPress={() => pronounce(w.en).catch(() => {})}
        accessibilityLabel={w.en}
        front={img ? <Image source={img} style={kitStyles.deckImg} resizeMode="cover" /> : <Text style={kitStyles.pickMeaning}>{w.en}</Text>}
      />
      <FadeIn key={`l${idx}`} from={10} delay={120} style={{ gap: 14 }}>
        <View style={kitStyles.learnRow}>
          <Text style={kitStyles.learnWord}>{w.en}</Text>
          <Pressable onPress={() => pronounce(w.en, { rate: 0.7 }).catch(() => {})} style={kitStyles.learnPlay} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-high" size={22} color={LT.accent} />
          </Pressable>
        </View>
        {gloss(w.native) ? <Text style={kitStyles.learnMeaning}>{gloss(w.native)}</Text> : null}
      </FadeIn>
      <View style={kitStyles.learnDots}>
        {words.map((_, i) => (
          <View key={i} style={[kitStyles.learnDot, i < idx && kitStyles.learnDotDone, i === idx && kitStyles.learnDotOn]} />
        ))}
      </View>
      <NextButton label={last ? t("Hadi bakalım, test zamanı!") : t("Sıradaki kelime")} onPress={() => (last ? onDone() : setIdx(idx + 1))} />
    </>
  );
}

/** The back of a word card after an answer: a small copy of the picture, the word, its meaning. */
function CardBack({ word }: { word: PathWord }) {
  const img = wordImage(word.en);
  return (
    <View style={kitStyles.cardBack}>
      {img ? <Image source={img} style={kitStyles.cardBackImg} resizeMode="cover" /> : null}
      <Text style={kitStyles.cardBackWord} numberOfLines={2} adjustsFontSizeToFit>
        {word.en}
      </Text>
      {gloss(word.native) ? <Text style={kitStyles.cardBackMeaning}>{gloss(word.native)}</Text> : null}
      <View style={kitStyles.cardBackPlay}>
        <Ionicons name="volume-high" size={18} color={LT.accent} />
      </View>
    </View>
  );
}

/**
 * Look at the picture and pick its word out of two (the meaning is shown when a word has no picture).
 * Right: the card turns over, the word is read and the next card comes by itself. Not right: that choice is marked
 * and they pick again; only the first try counts for the score. No "Devam" panel, so the page never scrolls.
 */
export function PickStep({
  words,
  tally,
  report,
  onDone,
}: {
  words: PathWord[];
  tally: (ok: boolean) => void;
  report: (i: number, n: number) => void;
  /** Kept for callers; the step no longer opens a panel below, so there is nothing to scroll to. */
  onAnswered?: () => void;
  onDone: () => void;
}) {
  const { say: pronounce } = usePathVoice();
  const { width, height } = useWindowDimensions();
  const [idx, setIdx] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const w = words[idx];
  const img = wordImage(w.en);
  // The word is heard after the answer: load it now so it plays the moment they choose.
  useEffect(() => warmTexts([w.en]), [w.en]);
  const options = useMemo(() => {
    const others = shuffle(words.filter((o) => o.en !== w.en)).slice(0, 3);
    return shuffle([w.en, ...others.map((o) => o.en)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
  const size = Math.round(Math.min(width - spacing.md * 2, height * 0.36, 320));

  useEffect(() => {
    report(idx, words.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const next = () => {
    if (idx + 1 >= words.length) onDone();
    else {
      setIdx(idx + 1);
      setWrong([]);
      setSolved(false);
    }
  };

  const choose = (o: string) => {
    if (solved || wrong.includes(o)) return;
    const ok = o === w.en;
    if (wrong.length === 0) tally(ok);
    mivoReact(ok);
    if (!ok) {
      haptics.warning();
      playSfx('wrong');
      setWrong([...wrong, o]);
      return;
    }
    haptics.success();
    playSfx('correct');
    setSolved(true);
    // The word is heard after the answer, so the sound never gives it away; then on to the next card.
    timers.current.push(setTimeout(() => pronounce(w.en).catch(() => {}), 250));
    timers.current.push(setTimeout(next, 1500));
  };

  return (
    <>
      <FadeIn>
        <StepHead tag={`${idx + 1}/${words.length}`} title={t("Bu ne?")} />
      </FadeIn>
      <WordCardDeck
        cardKey={idx}
        size={size}
        remaining={words.length - idx - 1}
        flipped={solved}
        tone={!solved ? 'none' : wrong.length === 0 ? 'ok' : 'bad'}
        onPress={solved ? () => pronounce(w.en).catch(() => {}) : undefined}
        accessibilityLabel={solved ? w.en : undefined}
        front={
          img ? (
            <Image source={img} style={kitStyles.deckImg} resizeMode="cover" />
          ) : (
            <Text style={kitStyles.pickMeaning}>{gloss(w.native)}</Text>
          )
        }
        back={<CardBack word={w} />}
      />
      <View style={kitStyles.optionsGrid}>
        {options.map((o, i) => (
          <Choice
            key={`${idx}-${o}`}
            grid
            label={o}
            index={i}
            state={wrong.includes(o) ? 'bad' : solved ? (o === w.en ? 'ok' : 'dim') : 'idle'}
            onPress={() => choose(o)}
          />
        ))}
      </View>
    </>
  );
}
