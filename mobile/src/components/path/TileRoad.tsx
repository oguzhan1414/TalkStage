import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { mivoHomeImages, mivoVoiceImages } from '../../assets/images';
import { stepTitle, stepType, type FlatStep } from '../../data/path';
import { t } from '../../i18n';
import { stepArt } from '../../lib/pathArt';
import { fonts } from '../../theme/tokens';

const INK = '#111111';
const MUTED = '#9A958E';
const GOLD = '#FFC21A';
const GOLD_EDGE = '#E8A200';
const ACCENT = '#7A5AF0';
const LOCK = '#E2DED8';
const LOCK_EDGE = '#CFCAC2';

export const TILE = 112;
export const TILE_NEXT = 124;
const ROW = 236;
/** Left and right column, as a share of the road's width. */
const COLS = [0.3, 0.7];
const CORNER = 18;

export type TilePoint = { x: number; y: number; step: number; letter?: boolean };
export type TileItem = { kind: 'step' | 'letter'; index: number; x: number; y: number };
export type TileLayout = { items: TileItem[]; chain: TilePoint[]; height: number; top: Record<number, number> };

/** One unit's steps zig-zag between two columns, one row each; Mivo's letter closes the unit in the other column. */
export function layoutTiles(steps: FlatStep[], width: number, letterIndex: number | null): TileLayout {
  const items: TileItem[] = [];
  const chain: TilePoint[] = [];
  const top: Record<number, number> = {};
  let y = TILE_NEXT / 2 + 14;
  steps.forEach((f, i) => {
    if (i > 0) y += ROW;
    const x = Math.round(width * COLS[i % 2]);
    items.push({ kind: 'step', index: f.index, x, y });
    chain.push({ x, y, step: f.index });
    top[f.index] = y - TILE_NEXT / 2 - 14;
  });
  if (letterIndex != null && steps.length) {
    y += ROW;
    const x = Math.round(width * COLS[steps.length % 2]);
    items.push({ kind: 'letter', index: letterIndex, x, y });
    chain.push({ x, y, step: letterIndex, letter: true });
  }
  return { items, chain, height: y + 150, top };
}

/**
 * The line between the tiles: out of a tile's side, across to the next column, round one corner and down into the
 * next tile. The part already walked is solid ink, the rest a grey dashed line.
 */
export function TileLines({ chain, current, width, height }: { chain: TilePoint[]; current: number; width: number; height: number }) {
  const paths = chain.slice(1).map((b, k) => {
    const a = chain[k];
    const dir = b.x > a.x ? 1 : -1;
    const startX = a.x + dir * (TILE_NEXT / 2 + 4);
    const endY = b.y - (b.letter ? 58 : TILE_NEXT / 2 + 10);
    const d = `M ${startX} ${a.y} L ${b.x - dir * CORNER} ${a.y} Q ${b.x} ${a.y} ${b.x} ${a.y + CORNER} L ${b.x} ${endY}`;
    return { d, walked: b.step <= current, key: k };
  });
  return (
    <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
      {paths.map((p) => (
        <Path
          key={p.key}
          d={p.d}
          stroke={p.walked ? INK : '#D6D0C8'}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={p.walked ? undefined : '2 11'}
          fill="none"
        />
      ))}
    </Svg>
  );
}

/** The next step's tile breathes: a soft lavender glow behind it. */
function Glow({ size, still }: { size: number; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [still, v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -12,
        top: -12,
        width: size + 24,
        height: size + 30,
        borderRadius: 40,
        backgroundColor: 'rgba(122,90,240,0.2)',
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.04] }) }],
      }}
    />
  );
}

/**
 * One step on the road: a slightly tilted rounded square with the picture on a hard coloured edge (gold when its
 * stars are in, ink with a lavender "go" tag on the next step, grey with a lock while locked), then its stars and title.
 * A tap on the tile opens the step card; the tag starts the step right away.
 */
export function TileStep({
  f,
  x,
  y,
  open,
  isNext,
  locked,
  done,
  stars,
  starsNode,
  cta,
  still,
  onPress,
  onStart,
  onSkip,
}: {
  f: FlatStep;
  x: number;
  y: number;
  open: boolean;
  isNext: boolean;
  locked: boolean;
  done: boolean;
  stars: number;
  starsNode: ReactNode;
  cta: string;
  still: boolean;
  onPress: () => void;
  onStart: () => void;
  /** The optional rehearsal, when it is the next step: a small "skip for now" under its title. */
  onSkip?: () => void;
}) {
  const s = f.step;
  const type = stepType(s);
  const art = stepArt(f);
  const fallback = type === 'scene' ? mivoVoiceImages.speak : mivoHomeImages.lessonGuide;
  const next = isNext && !locked;
  const size = next ? TILE_NEXT : TILE;
  const leftCol = x < 200;
  const rotate = leftCol ? '-3deg' : '3deg';
  const edge = locked ? LOCK : next || open ? INK : done ? GOLD : '#ECE6DC';
  const base = locked ? LOCK_EDGE : next || open ? INK : done ? GOLD_EDGE : '#DDD5C9';
  return (
    <>
      <View style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, transform: [{ rotate }] }}>
        {next ? <Glow size={size} still={still} /> : null}
        <View style={[styles.base, { backgroundColor: base, borderRadius: 30 }]} />
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${stepTitle(s)}. ${t("{{n}} / 3 yıldız", { n: stars })}`}
          accessibilityState={{ disabled: locked, selected: open }}
          style={({ pressed }) => [styles.tile, { borderColor: edge }, pressed && !locked && styles.pressed]}
        >
          <View style={[styles.clip, { backgroundColor: locked ? '#ECEEF2' : '#FFF0EA' }]}>
            <Image
              source={art ?? fallback}
              blurRadius={locked && art ? 6 : 0}
              style={art ? { width: '100%', height: '100%', opacity: locked ? 0.7 : 1 } : { width: '70%', height: '70%', opacity: locked ? 0.4 : 1 }}
              resizeMode={art ? 'cover' : 'contain'}
            />
            {locked ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.25)' }]} /> : null}
          </View>
        </Pressable>
        {locked ? (
          <View pointerEvents="none" style={styles.lock}>
            <Ionicons name="lock-closed" size={14} color={INK} />
          </View>
        ) : null}
        {next ? (
          <Pressable
            onPress={onStart}
            hitSlop={8}
            style={({ pressed }) => [styles.go, leftCol ? { left: size - 18 } : { right: size - 18 }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${cta}: ${stepTitle(s)}`}
          >
            <Text style={styles.goText} numberOfLines={1}>
              {cta}
            </Text>
            <Ionicons name={type === 'scene' ? 'mic' : 'play'} size={13} color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: x - 90, width: 180, top: y + size / 2 + 14, alignItems: 'center', gap: 6 }}>
        {!locked ? starsNode : null}
        <Text style={[styles.title, next && styles.titleNext, locked && { color: MUTED }]} numberOfLines={2}>
          {stepTitle(s)}
        </Text>
        {onSkip ? (
          <Pressable onPress={onSkip} hitSlop={8} style={styles.skip} accessibilityRole="button" accessibilityLabel={t("Şimdilik geç, okumaya devam et")}>
            <Text style={styles.skipText}>{t("Şimdilik geç")}</Text>
            <Ionicons name="play-skip-forward" size={12} color={MUTED} />
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  base: { position: 'absolute', left: 0, right: 0, top: 6, bottom: -6 },
  tile: { flex: 1, borderRadius: 30, borderWidth: 4, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  clip: { flex: 1, borderRadius: 26, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  lock: {
    position: 'absolute',
    right: -8,
    top: -8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  go: {
    position: 'absolute',
    top: -16,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: ACCENT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 4,
    borderBottomColor: '#4B32B8',
  },
  goText: { fontFamily: fonts.headingBold, fontSize: 15, color: '#FFFFFF', maxWidth: 110 },
  title: { fontFamily: fonts.headingBold, fontSize: 15, lineHeight: 19, color: INK, textAlign: 'center' },
  titleNext: { fontSize: 16, lineHeight: 20 },
  skip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  skipText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: MUTED },
  pressed: { transform: [{ scale: 0.97 }] },
});
