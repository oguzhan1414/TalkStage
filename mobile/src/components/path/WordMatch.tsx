import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PathWord } from '../../data/path';
import { gloss } from '../../data/path';
import { haptics } from '../../lib/haptics';
import { usePathVoice } from '../../lib/pathVoice';
import { mivoReact } from '../../lib/mivoBus';
import { playSfx } from '../../lib/sfx';
import { colors, fonts } from '../../theme/tokens';
import { FadeIn } from './anim';
import { LT } from './lessonTheme';

const ACCENT = LT.accent;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A second order where no item stays in its row, so a pair never sits side by side from the start. */
function shuffleApart(base: string[]): string[] {
  if (base.length < 2) return [...base];
  for (let tries = 0; tries < 40; tries++) {
    const next = shuffle(base);
    if (next.every((v, i) => v !== base[i])) return next;
  }
  return [...base.slice(1), base[0]];
}

/** A waveform that looks different for every word but stays the same for that word. */
function waveOf(text: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return Array.from({ length: 11 }, (_, i) => {
    h = Math.imul(h ^ (i + 1), 2654435761) >>> 0;
    const base = Math.sin((i / 10) * Math.PI) * 0.6 + 0.25;
    return Math.max(0.18, Math.min(1, base + ((h % 100) / 100 - 0.5) * 0.5));
  });
}

/**
 * Two columns to match: English words (or, with `audio`, their sound) on the left and their meanings on the right.
 * Tap one on each side. A picked card gets a purple frame; a right pair goes green with a hop and then turns flat and
 * grey in place; a wrong pair goes red and shakes, then returns to normal. The cards grow with the screen so the game fills it. `onDone(mistakes)` fires when every pair is matched.
 */
export function WordMatch({ words, onDone, audio }: { words: PathWord[]; onDone: (mistakes: number) => void; audio?: boolean }) {
  const { height } = useWindowDimensions();
  const { say } = usePathVoice();
  const left = useMemo(() => shuffle(words.map((w) => w.en)), [words]);
  const right = useMemo(() => shuffleApart(left), [left]);
  const [pickL, setPickL] = useState<string | null>(null);
  const [pickR, setPickR] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string[]>([]);
  const mistakes = useRef(0);
  const meaning = (en: string) => gloss(words.find((w) => w.en === en)?.native) || en;
  const cellH = Math.round(Math.max(60, Math.min(88, (height * 0.56) / Math.max(words.length, 1) - 14)));

  useEffect(() => {
    if (!pickL || !pickR) return;
    if (pickL === pickR) {
      mivoReact(true);
      haptics.selection();
      const next = new Set(matched).add(pickL);
      setMatched(next);
      setPickL(null);
      setPickR(null);
      if (next.size === words.length) {
        setTimeout(() => playSfx('correct'), 180);
        setTimeout(() => onDone(mistakes.current), 650);
      } else playSfx('match');
    } else {
      mivoReact(false);
      haptics.warning();
      playSfx('wrong');
      mistakes.current += 1;
      setWrong([`L:${pickL}`, `R:${pickR}`]);
      const id = setTimeout(() => {
        setWrong([]);
        setPickL(null);
        setPickR(null);
      }, 650);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickL, pickR]);

  return (
    <View style={styles.cols}>
      {(['L', 'R'] as const).map((side) => (
        <View key={side} style={styles.col}>
          {(side === 'L' ? left : right).map((en, i) => (
            <Cell
              key={`${side}-${en}`}
              label={side === 'L' ? en : meaning(en)}
              english={side === 'L'}
              wave={side === 'L' && audio ? waveOf(en) : undefined}
              height={cellH}
              index={i + (side === 'R' ? 1 : 0)}
              done={matched.has(en)}
              picked={side === 'L' ? pickL === en : pickR === en}
              wrong={wrong.includes(`${side}:${en}`)}
              locked={wrong.length > 0}
              onPress={() => {
                if (side === 'L') {
                  if (audio) say(en).catch(() => {});
                  setPickL(en);
                } else setPickR(en);
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

type Look = 'idle' | 'picked' | 'ok' | 'bad' | 'done';

/** Colours of each state: fill, frame, the thick bottom edge (the "key" depth) and the text. */
const LOOKS: Record<Look, { bg: string; border: string; edge: string; text: string }> = {
  idle: { bg: '#FFFFFF', border: '#E5E7EB', edge: '#D1D5DB', text: LT.ink },
  picked: { bg: LT.accentTint, border: LT.accentLine, edge: ACCENT, text: LT.accentDeep },
  ok: { bg: '#DCFCE7', border: '#4ADE80', edge: '#16A34A', text: '#15803D' },
  bad: { bg: '#FFE4E6', border: '#FB7185', edge: '#E11D48', text: '#BE123C' },
  done: { bg: '#FFFFFF', border: LT.lineSoft, edge: LT.lineSoft, text: LT.lineStrong },
};
const EDGE = 5;

/**
 * One card of the matching game, built like a key: a thick bottom edge it sinks into while pressed.
 * Right pair: both cards go bright green with a quick hop, then turn flat, grey and passive in place.
 * Wrong pair: both go bright red and shake, then return to normal.
 */
function Cell({
  label,
  english,
  wave,
  height,
  index,
  done,
  picked,
  wrong,
  locked,
  onPress,
}: {
  label: string;
  english: boolean;
  wave?: number[];
  height: number;
  index: number;
  done: boolean;
  picked: boolean;
  wrong: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  // A right pair shows green for a moment before it settles to the passive look.
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!wrong) return;
    shakeX.setValue(0);
    Animated.sequence(
      [-8, 8, -6, 6, -3, 0].map((toValue) => Animated.timing(shakeX, { toValue, duration: 50, useNativeDriver: true }))
    ).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrong]);
  useEffect(() => {
    if (!done) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.07, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }),
    ]).start();
    const id = setTimeout(() => setSettled(true), 520);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const look: Look = done ? (settled ? 'done' : 'ok') : wrong ? 'bad' : picked ? 'picked' : 'idle';
  const c = LOOKS[look];
  const flat = look === 'done';

  return (
    <FadeIn delay={60 + index * 60}>
      <Animated.View style={{ transform: [{ translateX: shakeX }, { scale }] }}>
        <Pressable disabled={done || locked} onPress={onPress} accessibilityRole="button" accessibilityLabel={wave ? undefined : label}>
          {({ pressed }) => {
            const down = pressed && !done && !locked;
            const edge = flat ? 2 : down ? 2 : EDGE;
            return (
              <View style={{ height, justifyContent: 'flex-end' }}>
                <View
                  style={[
                    styles.cell,
                    {
                      height: height - (EDGE - edge),
                      backgroundColor: c.bg,
                      borderColor: c.border,
                      borderBottomColor: c.edge,
                      borderBottomWidth: edge,
                    },
                  ]}
                >
                  {wave && done ? (
                    <View style={styles.audioRow}>
                      <Ionicons name="volume-high" size={22} color={c.text} />
                      <Text style={[styles.cellText, styles.cellEn, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                        {label}
                      </Text>
                    </View>
                  ) : wave ? (
                    <View style={styles.audioRow}>
                      <Ionicons name="volume-high" size={26} color={look === 'idle' ? '#3B82F6' : c.text} />
                      <View style={styles.wave}>
                        {wave.map((v, i) => (
                          <View key={i} style={[styles.waveBar, { height: 6 + v * 30, backgroundColor: look === 'idle' ? '#3B82F6' : c.text }]} />
                        ))}
                      </View>
                    </View>
                  ) : (
                    <Text
                      style={[styles.cellText, english && styles.cellEn, { color: c.text }]}
                      numberOfLines={label.trim().includes(' ') ? 2 : 1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.5}
                    >
                      {label}
                    </Text>
                  )}
                </View>
              </View>
            );
          }}
        </Pressable>
      </Animated.View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 14, paddingTop: 8 },
  col: { flex: 1, gap: 12 },
  cell: {
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  cellText: { fontFamily: fonts.bodyMedium, fontSize: 18, textAlign: 'center' },
  cellEn: { fontFamily: fonts.headingBold },
  audioRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 40 },
  waveBar: { width: 4, borderRadius: 2 },
});
