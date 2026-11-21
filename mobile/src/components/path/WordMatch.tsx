import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PathWord } from '../../data/path';
import { gloss } from '../../data/path';
import { haptics } from '../../lib/haptics';
import { usePathVoice } from '../../lib/pathVoice';
import { playSfx } from '../../lib/sfx';
import { colors, fonts } from '../../theme/tokens';
import { FadeIn } from './anim';

const PURPLE = '#7C3AED';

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
 * Tap one on each side. A picked card gets a purple frame; a right pair hops together and fades to a quiet, passive
 * card in the same place; a wrong pair flushes red for a moment and goes back to normal. The cards grow with the screen so the game fills it. `onDone(mistakes)` fires when every pair is matched.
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
  // Right pair: both cards hop at the same moment, then fade to a quiet, passive card in the same place.
  const hop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  // Wrong pair: a short red flush that eases back to normal.
  const red = useRef(new Animated.Value(0)).current;
  const [flushing, setFlushing] = useState(false);
  useEffect(() => {
    if (wrong) {
      setFlushing(true);
      Animated.timing(red, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    } else if (flushing) {
      Animated.timing(red, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(() => setFlushing(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrong]);
  useEffect(() => {
    if (!done) return;
    Animated.sequence([
      Animated.timing(hop, { toValue: -12, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 5, tension: 180, useNativeDriver: true }),
    ]).start();
    Animated.timing(fade, { toValue: 1, duration: 360, delay: 280, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const doneStyle = {
    backgroundColor: fade.interpolate({ inputRange: [0, 1], outputRange: ['#F5F3FF', '#F1F5F9'] }),
    borderColor: fade.interpolate({ inputRange: [0, 1], outputRange: ['#A78BFA', '#E2E8F0'] }),
    opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }),
  };
  const redStyle = {
    backgroundColor: red.interpolate({ inputRange: [0, 1], outputRange: ['#FFFFFF', '#FFE4E6'] }),
    borderColor: red.interpolate({ inputRange: [0, 1], outputRange: ['#E6EAF2', '#FB7185'] }),
    borderBottomColor: red.interpolate({ inputRange: [0, 1], outputRange: ['#E6EAF2', colors.error] }),
  };
  const tint = wrong ? colors.error : picked ? PURPLE : '#3B82F6';

  return (
    <FadeIn delay={60 + index * 60}>
      <Animated.View style={{ transform: [{ translateY: hop }] }}>
        <View>
          <Pressable disabled={done || locked} onPress={onPress} accessibilityRole="button" accessibilityLabel={wave ? undefined : label}>
            <Animated.View
              style={[
                styles.cell,
                { height },
                picked && styles.cellPicked,
                (wrong || flushing) && redStyle,
                done && doneStyle,
              ]}
            >
              {wave && done ? (
                <View style={styles.audioRow}>
                  <Ionicons name="volume-high" size={22} color="#94A3B8" />
                  <Text style={[styles.cellText, styles.cellEn, styles.cellTextDone]} numberOfLines={1} adjustsFontSizeToFit>
                    {label}
                  </Text>
                </View>
              ) : wave ? (
                <View style={styles.audioRow}>
                  <Ionicons name="volume-high" size={26} color={tint} />
                  <View style={styles.wave}>
                    {wave.map((v, i) => (
                      <View key={i} style={[styles.waveBar, { height: 6 + v * 30, backgroundColor: tint }]} />
                    ))}
                  </View>
                </View>
              ) : (
                <Text style={[styles.cellText, english && styles.cellEn, done && styles.cellTextDone]} numberOfLines={label.trim().includes(' ') ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {label}
                </Text>
              )}
            </Animated.View>
          </Pressable>
        </View>
      </Animated.View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 14, paddingTop: 8 },
  col: { flex: 1, gap: 14 },
  // Plain white, tactile cards (a thicker bottom edge instead of a shadow, which looked grey on Android).
  cell: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#E6EAF2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  // Selected: a purple frame.
  cellPicked: { borderColor: '#A78BFA', borderBottomColor: PURPLE, backgroundColor: '#F5F3FF' },
  cellText: { fontFamily: fonts.bodyMedium, fontSize: 18, color: colors.textHeading, textAlign: 'center' },
  cellEn: { fontFamily: fonts.headingBold },
  cellTextDone: { color: '#64748B' },
  audioRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 40 },
  waveBar: { width: 4, borderRadius: 2 },
});
