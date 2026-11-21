import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, Path, Rect, Circle } from 'react-native-svg';

import { LETTER_GLYPHS } from '../../assets/letterGlyphs';
import { playSfx } from '../../lib/sfx';

/**
 * Harf Arkadaşları: letters of the app font as little sticker characters (ink outline, white sticker edge, a soft
 * shadow, a light "belly" in their holes, feet and a face). Drawn with react-native-svg from the glyph outlines in
 * assets/letterGlyphs.ts, so they are sharp at any size and weigh almost nothing. Design: design/characters/letters.js.
 *
 * LetterWord spells a word with them: the letters drop in one by one, land with a squash, then hop together.
 */

const INK = '#22163B';
const CAP = 745;
const PAD = 70; // room around the glyph for the outline, the sticker edge and the arms of the face
const FOOT = 90; // room under the baseline for the feet

type Palette = { color: string; dark: string; light: string };
const PALETTE: Palette[] = [
  { color: '#FF7A59', dark: '#E2553A', light: '#FFE3DA' },
  { color: '#8B5CF6', dark: '#6D3FE0', light: '#EDE5FF' },
  { color: '#2DD4A7', dark: '#16B08A', light: '#D8F8EE' },
  { color: '#FFC531', dark: '#F0A500', light: '#FFF2C7' },
  { color: '#38BDF8', dark: '#0EA5E9', light: '#DDF3FE' },
  { color: '#F472B6', dark: '#DB2777', light: '#FDE2F0' },
];

type Mood = 'smile' | 'open' | 'grin' | 'oh';
const MOODS: Mood[] = ['open', 'smile', 'grin', 'oh', 'smile', 'open'];

/** Where the face sits on letters whose strokes would cross it (fraction of the cap height, x offset in font units). */
const FACE_AT: Record<string, { fy?: number; dx?: number; mouth?: number }> = {
  A: { fy: 0.5, mouth: 140 },
  B: { fy: 0.74, dx: 30, mouth: 250 },
  E: { fy: 0.74, dx: 40, mouth: 250 },
  G: { fy: 0.68, dx: -50 },
  R: { fy: 0.74, dx: -10, mouth: 250 },
  S: { fy: 0.66 },
  Z: { fy: 0.72 },
  M: { fy: 0.62 },
  W: { fy: 0.62 },
};

export function LetterBuddy({ letter, height, index = 0 }: { letter: string; height: number; index?: number }) {
  const g = LETTER_GLYPHS[letter];
  const id = useMemo(() => `lb${letter.charCodeAt(0)}_${index}_${Math.random().toString(36).slice(2, 7)}`, [letter, index]);
  if (!g) return null;
  const pal = letter === '!' ? PALETTE[3] : PALETTE[index % PALETTE.length];
  const mood = MOODS[index % MOODS.length];
  const x0 = g.minX - PAD;
  const w = g.maxX - g.minX + PAD * 2;
  const top = -(CAP + PAD);
  const h = CAP + PAD + FOOT;
  const k = height / h; // px per font unit
  const u = (px: number) => px / k; // a size in px, in font units
  const ink = u(5);
  const subs = g.d.split(/(?=M)/).filter(Boolean);
  const flip = 'scale(1 -1)';
  const cx = (g.minX + g.maxX) / 2 + (FACE_AT[letter]?.dx ?? 0);
  const cy = -CAP * (FACE_AT[letter]?.fy ?? 0.6);
  const my = cy + (FACE_AT[letter]?.mouth ?? 120);
  const footY = u(6);
  const footDx = Math.min(u(22), (g.maxX - g.minX) * 0.3);
  const hasFace = letter !== '!' && letter !== 'I';
  const eyeR = u(10.5);
  const eye = (x: number) => (
    <G key={x}>
      <Ellipse cx={x} cy={cy} rx={eyeR} ry={eyeR * 1.15} fill="#FFFFFF" stroke={INK} strokeWidth={u(3.5)} />
      <Circle cx={x + u(1.6)} cy={cy + u(1.6)} r={eyeR * 0.5} fill={INK} />
      <Circle cx={x - u(0.4)} cy={cy - u(1.6)} r={eyeR * 0.18} fill="#FFFFFF" />
    </G>
  );
  const ew = Math.min(u(17), (g.maxX - g.minX) * 0.24);
  const mouth = (() => {
    const s = u(9);
    if (mood === 'oh') return <Ellipse cx={cx} cy={my + s * 0.4} rx={s * 0.6} ry={s * 0.75} fill={INK} />;
    if (mood === 'smile') return <Path d={`M${cx - s} ${my} Q${cx} ${my + s * 1.1} ${cx + s} ${my}`} stroke={INK} strokeWidth={u(4)} strokeLinecap="round" fill="none" />;
    const d = `M${cx - s * 1.2} ${my - s * 0.1} Q${cx} ${my + s * 2} ${cx + s * 1.2} ${my - s * 0.1} Z`;
    return (
      <G>
        <Path d={d} fill={INK} />
        {mood === 'grin' ? (
          <Rect x={cx - s * 0.55} y={my} width={s * 1.1} height={s * 0.5} rx={s * 0.15} fill="#FFFFFF" />
        ) : (
          <Ellipse cx={cx} cy={my + s * 0.9} rx={s * 0.5} ry={s * 0.3} fill="#FF6B8A" />
        )}
      </G>
    );
  })();

  return (
    <Svg width={w * k} height={height} viewBox={`${x0} ${top} ${w} ${h}`}>
      <Defs>
        <ClipPath id={id}>
          {subs.map((d, i) => (
            <Path key={i} d={d} transform={flip} />
          ))}
        </ClipPath>
      </Defs>
      {/* flat shadow */}
      <G transform={`translate(${u(4)} ${u(5)})`} opacity={0.16}>
        {subs.map((d, i) => (
          <Path key={i} d={d} transform={flip} fill={INK} stroke={INK} strokeWidth={ink} strokeLinejoin="round" />
        ))}
        <Ellipse cx={cx - footDx} cy={footY} rx={u(13)} ry={u(7)} fill={INK} />
        <Ellipse cx={cx + footDx} cy={footY} rx={u(13)} ry={u(7)} fill={INK} />
      </G>
      {/* white sticker edge */}
      {subs.map((d, i) => (
        <Path key={i} d={d} transform={flip} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={ink + u(14)} strokeLinejoin="round" />
      ))}
      <Ellipse cx={cx - footDx} cy={footY} rx={u(19)} ry={u(12)} fill="#FFFFFF" />
      <Ellipse cx={cx + footDx} cy={footY} rx={u(19)} ry={u(12)} fill="#FFFFFF" />
      {/* feet */}
      <Ellipse cx={cx - footDx} cy={footY} rx={u(13)} ry={u(7)} fill={pal.dark} stroke={INK} strokeWidth={u(3.5)} />
      <Ellipse cx={cx + footDx} cy={footY} rx={u(13)} ry={u(7)} fill={pal.dark} stroke={INK} strokeWidth={u(3.5)} />
      {/* the belly in the holes, then the letter */}
      {subs.map((d, i) => (
        <Path key={i} d={d} transform={flip} fill={pal.light} />
      ))}
      <Path d={g.d} transform={flip} fill={pal.color} stroke={INK} strokeWidth={ink} strokeLinejoin="round" />
      <G clipPath={`url(#${id})`}>
        <Rect x={g.minX} y={-CAP - 20} width={g.maxX - g.minX} height={CAP * 0.15} fill="#FFFFFF" opacity={0.3} />
      </G>
      {hasFace ? (
        <G>
          {eye(cx - ew)}
          {eye(cx + ew)}
          <Ellipse cx={cx - ew * 1.9} cy={cy + u(13)} rx={u(6)} ry={u(3.6)} fill="#FF6B8A" opacity={0.5} />
          <Ellipse cx={cx + ew * 1.9} cy={cy + u(13)} rx={u(6)} ry={u(3.6)} fill="#FF6B8A" opacity={0.5} />
          {mouth}
        </G>
      ) : null}
    </Svg>
  );
}

/** One letter that drops in after `delay`, lands with a squash and later hops with the others. */
function DroppingLetter({ letter, index, height, delay, hopAt, sound }: { letter: string; index: number; height: number; delay: number; hopAt: number; sound: boolean }) {
  const y = useRef(new Animated.Value(-height * 3)).current;
  const sq = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(index % 2 ? 14 : -14)).current;
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const land = setTimeout(() => {
      Animated.parallel([
        Animated.timing(op, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(spin, { toValue: 0, duration: 380, useNativeDriver: true }),
      ]).start(() => {
        if (sound) playSfx('tap');
        sq.setValue(0.78);
        Animated.spring(sq, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }).start();
      });
    }, delay);
    const hop = setTimeout(() => {
      Animated.sequence([
        Animated.timing(y, { toValue: -height * 0.28, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.spring(sq, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }),
      ]).start();
    }, hopAt + index * 70);
    return () => {
      clearTimeout(land);
      clearTimeout(hop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={{
        marginHorizontal: -height * 0.05,
        opacity: op,
        transform: [
          { translateY: y },
          { rotate: spin.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) },
          { translateY: height * 0.5 },
          { scaleY: sq },
          { scaleX: sq.interpolate({ inputRange: [0.7, 1, 1.2], outputRange: [1.18, 1, 0.92] }) },
          { translateY: -height * 0.5 },
        ],
      }}
    >
      <LetterBuddy letter={letter} height={height} index={index} />
    </Animated.View>
  );
}

/** Spells `word` with Harf Arkadaşları: they drop in one by one from `delay` ms, then hop together. */
export function LetterWord({ word, height, delay = 0 }: { word: string; height: number; delay?: number }) {
  const letters = word.split('').filter((c) => LETTER_GLYPHS[c]);
  const step = 130;
  const hopAt = delay + letters.length * step + 420;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' }} accessibilityLabel={word}>
      {letters.map((c, i) => (
        <DroppingLetter key={`${c}${i}`} letter={c} index={i} height={height} delay={delay + i * step} hopAt={hopAt} sound={i < 6} />
      ))}
    </View>
  );
}
