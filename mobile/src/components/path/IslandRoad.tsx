import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { mivoHomeImages, mivoVoiceImages } from '../../assets/images';
import { loc, stepTitle, stepType, type FlatStep, type PathUnit } from '../../data/path';
import { t } from '../../i18n';
import { stepArt } from '../../lib/pathArt';
import { fonts } from '../../theme/tokens';

/**
 * Today's road: each step a slightly tilted rounded-square tile standing on a small coloured island (peach when done,
 * lavender for the next one, grey when locked), the islands joined by footprints (gold behind the learner, grey ahead),
 * faint Bristol figures in the background (clouds, balloons, birds, plants, waves, the bridge at a unit change), lots of
 * room around everything. The layout is computed, not measured, so the screen knows every position up front.
 */

const INK = '#111111';
const GOLD = '#F5A300';
const MUTED = '#8A8A90';
export const ROAD_TILE = 104;
export const ROAD_TILE_BIG = 124;
const ROW = 214;
const COLS = [0.5, 0.26, 0.5, 0.74];
const ISLAND: Record<IslandState, { top: string; edge: string }> = {
  done: { top: '#FFE6D9', edge: '#F4C3AE' },
  now: { top: '#ECE7FF', edge: '#CDBFFF' },
  locked: { top: '#ECECF0', edge: '#DCDCE2' },
  letter: { top: '#FFEDE4', edge: '#F6D2C2' },
};
type IslandState = 'done' | 'now' | 'locked' | 'letter';

export type RoadPoint = { x: number; y: number; step: number };
export type RoadItem =
  | { kind: 'step'; index: number; x: number; y: number }
  | { kind: 'letter'; index: number; x: number; y: number }
  | { kind: 'ribbon'; index: number; y: number };
export type RoadLayout = { items: RoadItem[]; chain: RoadPoint[]; height: number; top: Record<number, number> };

/** Where everything goes: steps zigzag down the columns; a unit change adds Mivo's letter island and the unit ribbon. */
export function layoutRoad(steps: FlatStep[], width: number): RoadLayout {
  const items: RoadItem[] = [];
  const chain: RoadPoint[] = [];
  const top: Record<number, number> = {};
  let y = 84;
  steps.forEach((f, i) => {
    if (i > 0 && f.unit.id !== steps[i - 1].unit.id) {
      y += 176;
      const lx = Math.round(width * 0.42);
      items.push({ kind: 'letter', index: i, x: lx, y });
      chain.push({ x: lx, y, step: i });
      y += 128;
      items.push({ kind: 'ribbon', index: i, y });
      top[i] = y - 40;
      y += 156;
    } else if (i > 0) {
      y += ROW;
    }
    const x = Math.round(width * COLS[i % COLS.length]);
    items.push({ kind: 'step', index: i, x, y });
    chain.push({ x, y, step: i });
    if (top[i] == null) top[i] = y - ROAD_TILE_BIG / 2 - 20;
  });
  return { items, chain, height: y + 150, top };
}

function blob(cx: number, cy: number, r: number, seed: number, sx = 1.25, sy = 0.62) {
  const n = 10;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + 0.08 * Math.sin(3 * a + seed) + 0.05 * Math.cos(5 * a + seed * 2));
    pts.push([cx + rr * Math.cos(a) * sx, cy + rr * Math.sin(a) * sy]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

/** A small island under a tile (or the letter), drawn in its own little canvas centred on (x, y). */
export function IslandBase({ x, y, r, state, seed }: { x: number; y: number; r: number; state: IslandState; seed: number }) {
  const w = Math.ceil(r * 1.25 * 1.2 * 2);
  const h = Math.ceil(r * 0.62 * 1.2 * 2) + 12;
  const { top, edge } = ISLAND[state];
  return (
    <Svg pointerEvents="none" width={w} height={h} style={{ position: 'absolute', left: x - w / 2, top: y - h / 2 + 6 }}>
      <Path d={blob(w / 2, h / 2 + 3, r, seed)} fill={edge} />
      <Path d={blob(w / 2, h / 2 - 3, r, seed)} fill={top} />
    </Svg>
  );
}

function cubic(p: number[][], tt: number) {
  const u = 1 - tt;
  return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * tt * p[1][k] + 3 * u * tt * tt * p[2][k] + tt * tt * tt * p[3][k]);
}

/** One faint figure in the empty side of a gap: cloud, balloon, plant, waves, birds or a sparkle. */
function Decor({ kind, x, y }: { kind: number; x: number; y: number }) {
  switch (kind) {
    case 0:
      return <Path d={`M${x - 30} ${y + 8} a14 14 0 0 1 10 -20 a18 18 0 0 1 32 -4 a13 13 0 0 1 18 14 a9 9 0 0 1 -2 18 h-52 a9 9 0 0 1 -6 -8z`} fill="#FFFFFF" />;
    case 1:
      return (
        <G opacity={0.55}>
          <Path d={`M${x} ${y - 26} C ${x + 18} ${y - 26}, ${x + 24} ${y - 8}, ${x + 14} ${y + 8} L ${x + 6} ${y + 20} L ${x - 6} ${y + 20} L ${x - 14} ${y + 8} C ${x - 24} ${y - 8}, ${x - 18} ${y - 26}, ${x} ${y - 26} Z`} fill="#FFD9C7" />
          <Path d={`M${x} ${y - 26} C ${x + 6} ${y - 14}, ${x + 6} ${y + 6}, ${x + 3} ${y + 20} M${x} ${y - 26} C ${x - 6} ${y - 14}, ${x - 6} ${y + 6}, ${x - 3} ${y + 20}`} fill="none" stroke="#F2B9A3" strokeWidth={1.6} />
          <Rect x={x - 5} y={y + 24} width={10} height={7} rx={2} fill="#E9B08F" />
        </G>
      );
    case 2:
      return (
        <G opacity={0.85}>
          <Path d={`M${x} ${y} C ${x - 2} ${y - 10}, ${x - 8} ${y - 14}, ${x - 12} ${y - 14} C ${x - 10} ${y - 8}, ${x - 6} ${y - 3}, ${x} ${y} Z`} fill="#CFE6CF" />
          <Path d={`M${x} ${y} C ${x + 2} ${y - 12}, ${x + 8} ${y - 18}, ${x + 13} ${y - 18} C ${x + 11} ${y - 10}, ${x + 6} ${y - 3}, ${x} ${y} Z`} fill="#BFDDBF" />
        </G>
      );
    case 3:
      return <Path d={`M${x - 18} ${y} q 6 -6 12 0 t 12 0 t 12 0`} fill="none" stroke="#CFE3EC" strokeWidth={2.4} strokeLinecap="round" />;
    case 4:
      return (
        <G>
          <Path d={`M${x - 6} ${y} q 3 -4 6 0 q 3 -4 6 0`} fill="none" stroke="#C9C9D1" strokeWidth={1.6} strokeLinecap="round" />
          <Path d={`M${x + 12} ${y - 9} q 3 -4 6 0 q 3 -4 6 0`} fill="none" stroke="#C9C9D1" strokeWidth={1.6} strokeLinecap="round" />
        </G>
      );
    default:
      return (
        <G opacity={0.85}>
          <Path d={`M${x} ${y - 5} L${x + 1.4} ${y - 1.4} L${x + 5} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 5} L${x - 1.4} ${y + 1.4} L${x - 5} ${y} L${x - 1.4} ${y - 1.4} Z`} fill="#FFD27A" />
          <Path d={`M${x + 22} ${y + 14} L${x + 23} ${y + 16} L${x + 25} ${y + 17} L${x + 23} ${y + 18} L${x + 22} ${y + 20} L${x + 21} ${y + 18} L${x + 19} ${y + 17} L${x + 21} ${y + 16} Z`} fill="#FFD27A" />
        </G>
      );
  }
}

/** The way from one island to the next: footprints (gold if the learner walked it) and one faint figure beside it. */
export function RoadGap({ from, to, gold, seed, width }: { from: RoadPoint; to: RoadPoint; gold: boolean; seed: number; width: number }) {
  const h = to.y - from.y;
  const a = [from.x, 0];
  const b = [to.x, h];
  const pts = [a, [a[0], h * 0.5], [b[0], h * 0.5], b];
  const prints: { x: number; y: number; deg: number }[] = [];
  let prev = cubic(pts, 0);
  let acc = 0;
  let side = 1;
  for (let i = 1; i <= 160; i++) {
    const p = cubic(pts, i / 160);
    acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    if (acc >= 20) {
      acc = 0;
      const nearA = Math.hypot(p[0] - a[0], p[1] - a[1]);
      const nearB = Math.hypot(p[0] - b[0], p[1] - b[1]);
      if (nearA > 92 && nearB > 92) {
        const ang = Math.atan2(p[1] - prev[1], p[0] - prev[0]);
        prints.push({ x: p[0] - Math.sin(ang) * 7 * side, y: p[1] + Math.cos(ang) * 7 * side, deg: (ang * 180) / Math.PI + 90 });
        side = -side;
      }
    }
    prev = p;
  }
  const midX = (from.x + to.x) / 2;
  const decoX = midX < width / 2 ? width - 36 : 36;
  const col = gold ? GOLD : '#C6C6CD';
  return (
    <Svg pointerEvents="none" width={width} height={h} style={{ position: 'absolute', left: 0, top: from.y }}>
      <Decor kind={seed % 6} x={decoX} y={h * 0.5} />
      {prints.map((p, k) => (
        <G key={k} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.deg.toFixed(1)})`}>
          <Ellipse cx={0} cy={1.5} rx={4.2} ry={6} fill={col} />
          <Circle cx={0} cy={-7} r={2.5} fill={col} />
        </G>
      ))}
    </Svg>
  );
}

/** The next unit's ribbon, with the Clifton bridge drawn faintly behind it. */
export function RoadRibbon({ unit, y, width }: { unit: PathUnit; y: number; width: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, width, top: y - 30, height: 60, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={width} height={60} style={StyleSheet.absoluteFill} opacity={0.35}>
        <Path d={`M8 48 H ${width - 8}`} stroke="#C9C9D1" strokeWidth={3} />
        <Rect x={width * 0.2} y={8} width={9} height={40} rx={2} fill="#C9C9D1" />
        <Rect x={width * 0.8 - 9} y={8} width={9} height={40} rx={2} fill="#C9C9D1" />
        <Path d={`M8 16 Q ${width * 0.2} 12 ${width * 0.2 + 4} 9 Q ${width * 0.5} 64 ${width * 0.8 - 4} 9 Q ${width * 0.8} 12 ${width - 8} 16`} fill="none" stroke="#C9C9D1" strokeWidth={2} />
      </Svg>
      <View style={styles.ribbon}>
        <View style={styles.ribbonNum}>
          <Text style={styles.ribbonNumText}>{unit.number}</Text>
        </View>
        <Text style={styles.ribbonText} numberOfLines={1}>
          {loc(unit.title)}
        </Text>
      </View>
    </View>
  );
}

/** The next step's tile breathes: a soft lavender halo behind it. */
function Halo({ size, still, rotate }: { size: number; still: boolean; rotate: string }) {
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
        left: -16,
        top: -16,
        width: size + 32,
        height: size + 32,
        borderRadius: 44,
        backgroundColor: 'rgba(205,191,255,0.45)',
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
        transform: [{ rotate }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] }) }],
      }}
    />
  );
}

/**
 * One step: its island, the tilted tile with the picture (blurred with a lock while locked), a black "go" tag on the
 * next step that starts it right away, and the title with the stars under the island. A tap on the tile opens the
 * step card; the open step wears a black edge.
 */
export function StepIsland({
  f,
  x,
  y,
  open,
  isNext,
  locked,
  stars,
  starsNode,
  cta,
  still,
  onPress,
  onStart,
}: {
  f: FlatStep;
  x: number;
  y: number;
  open: boolean;
  isNext: boolean;
  locked: boolean;
  stars: number;
  starsNode: ReactNode;
  cta: string;
  still: boolean;
  onPress: () => void;
  onStart: () => void;
}) {
  const s = f.step;
  const type = stepType(s);
  const art = stepArt(f);
  const fallback = type === 'scene' ? mivoVoiceImages.speak : mivoHomeImages.lessonGuide;
  const big = isNext || open;
  const size = big ? ROAD_TILE_BIG : ROAD_TILE;
  const inner = size - 12;
  const r = big ? 66 : 58;
  const rotate = f.index % 2 ? '-3deg' : '3deg';
  const state: IslandState = locked ? 'locked' : isNext ? 'now' : 'done';
  const edge = open || (isNext && !locked);
  return (
    <>
      <IslandBase x={x} y={y + 26} r={r} state={state} seed={f.index * 1.7} />
      <View style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, transform: [{ rotate }] }}>
        {isNext && !locked ? <Halo size={size} still={still} rotate="0deg" /> : null}
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${stepTitle(s)}. ${t("{{n}} / 3 yıldız", { n: stars })}`}
          accessibilityState={{ disabled: locked, selected: open }}
          // Shadow on this view, rounded clip on the inner one (Android can draw a view with both blank).
          style={({ pressed }) => [styles.tile, { borderRadius: big ? 36 : 32 }, edge && styles.tileEdge, pressed && !locked && styles.pressed]}
        >
          <View style={[styles.tileClip, { width: inner, height: inner, borderRadius: big ? 30 : 26, backgroundColor: locked ? '#ECEEF2' : '#FFF0EA' }]}>
            <Image
              source={art ?? fallback}
              blurRadius={locked && art ? 7 : 0}
              style={art ? { width: inner, height: inner, opacity: locked ? 0.85 : 1 } : { width: inner * 0.7, height: inner * 0.7, opacity: locked ? 0.4 : 1 }}
              resizeMode={art ? 'cover' : 'contain'}
            />
            {locked ? (
              <>
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.18)' }]} />
                <View style={styles.lock}>
                  <Ionicons name="lock-closed" size={14} color={INK} />
                </View>
              </>
            ) : null}
          </View>
        </Pressable>
        {isNext && !locked ? (
          <Pressable onPress={onStart} hitSlop={8} style={({ pressed }) => [styles.go, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${cta}: ${stepTitle(s)}`}>
            <Ionicons name={type === 'scene' ? 'mic' : 'play'} size={11} color="#FFFFFF" />
            <Text style={styles.goText} numberOfLines={1}>
              {cta}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: x - 90, width: 180, top: y + 26 + r * 0.62 + 14, alignItems: 'center', gap: 5 }}>
        <Text style={[styles.title, big && styles.titleBig, locked && { color: MUTED }]} numberOfLines={2}>
          {stepTitle(s)}
        </Text>
        {!locked ? starsNode : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  tileEdge: { borderWidth: 3, borderColor: INK },
  tileClip: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  go: {
    position: 'absolute',
    right: -14,
    top: -12,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: INK,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  goText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#FFFFFF', maxWidth: 90 },
  title: { fontFamily: fonts.headingSemiBold, fontSize: 14, lineHeight: 18, color: INK, textAlign: 'center' },
  titleBig: { fontFamily: fonts.headingBold, fontSize: 15 },
  pressed: { transform: [{ scale: 0.97 }] },
  ribbon: {
    height: 36,
    paddingLeft: 7,
    paddingRight: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '80%',
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  ribbonNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#F5F5F7', alignItems: 'center', justifyContent: 'center' },
  ribbonNumText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#6B6B6B' },
  ribbonText: { flexShrink: 1, fontFamily: fonts.headingBold, fontSize: 14, color: INK },
});
