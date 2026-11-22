import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { mivoHomeImages, mivoVoiceImages } from '../../assets/images';
import { loc, stepTitle, stepType, type FlatStep, type PathUnit } from '../../data/path';
import { t } from '../../i18n';
import { stepArt } from '../../lib/pathArt';
import { fonts } from '../../theme/tokens';

/**
 * Today's road: each step a slightly tilted rounded-square tile standing on a small coloured island (peach when done,
 * a colour of its own from a small palette, grey when locked), the islands joined by a soft road (gold where the
 * learner walked, sand ahead) that leaves under each title and arrives at the next tile,
 * faint Bristol figures in the background (clouds, balloons, birds, plants, waves, the bridge at a unit change), lots of
 * room around everything. The layout is computed, not measured, so the screen knows every position up front.
 */

const INK = '#111111';
const GOLD = '#F5A300';
const MUTED = '#8A8A90';
export const ROAD_TILE = 132;
export const ROAD_TILE_BIG = 150;
const ROW = 312;
const COLS = [0.5, 0.32, 0.5, 0.68];
/** Island colours: each step gets the next one (pink, sky, coral, mint, lavender, peach); locked ones are grey. */
const PALETTE = [
  { top: '#FFE1EC', edge: '#F2B6CC' },
  { top: '#DDEEFF', edge: '#A9CFF2' },
  { top: '#FFE0DA', edge: '#F2AC9F' },
  { top: '#DDF4E7', edge: '#A6DABD' },
  { top: '#ECE7FF', edge: '#CBBDFF' },
  { top: '#FFE8D6', edge: '#F3C39F' },
];
const LOCKED_ISLAND = { top: '#ECECF0', edge: '#DCDCE2' };
const LETTER_ISLAND = { top: '#FFEDE4', edge: '#F6D2C2' };
type IslandColors = { top: string; edge: string };
/**
 * The island under a tile: a wide, flat oval clearly bigger than the tile, its centre a little below the tile's
 * middle. The title and stars sit under it; the road leaves right under the stars and arrives just above the next tile.
 */
const islandR = (tile: number) => Math.round(tile * 0.72);
const ISLAND_SX = 1;
const ISLAND_SY = 0.42;
const islandDy = (tile: number) => Math.round(tile * 0.32);
const labelTop = (tile: number) => islandDy(tile) + Math.round(islandR(tile) * ISLAND_SY * 1.12) + 12;
const LEAVE_STEP = labelTop(ROAD_TILE_BIG) + 66;
const ARRIVE_STEP = ROAD_TILE_BIG / 2 + 6;
const LEAVE_LETTER = 104;
const ARRIVE_LETTER = 74;

export type RoadPoint = { x: number; y: number; step: number; letter?: boolean };
export type RoadItem = { kind: 'step'; index: number; x: number; y: number } | { kind: 'letter'; index: number; x: number; y: number };
export type RoadLayout = { items: RoadItem[]; chain: RoadPoint[]; height: number; top: Record<number, number> };

/**
 * One unit's road: its steps zigzag down the columns, then (if another unit follows) Mivo's letter island. Indexes and
 * `top` are the steps' level-wide indexes; the letter's index is the next unit's first step.
 */
export function layoutRoad(steps: FlatStep[], width: number, letterIndex: number | null): RoadLayout {
  const items: RoadItem[] = [];
  const chain: RoadPoint[] = [];
  const top: Record<number, number> = {};
  let y = ROAD_TILE_BIG / 2 + 16;
  steps.forEach((f, i) => {
    if (i > 0) y += ROW;
    const x = Math.round(width * COLS[i % COLS.length]);
    items.push({ kind: 'step', index: f.index, x, y });
    chain.push({ x, y, step: f.index });
    top[f.index] = y - ROAD_TILE_BIG / 2 - 16;
  });
  if (letterIndex != null && steps.length) {
    y += 330;
    const x = Math.round(width * 0.42);
    items.push({ kind: 'letter', index: letterIndex, x, y });
    chain.push({ x, y, step: letterIndex, letter: true });
    y += 40;
  }
  return { items, chain, height: y + 150, top };
}

function blob(cx: number, cy: number, r: number, seed: number, sx = 1.15, sy = 0.62) {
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
export function IslandBase({ x, y, r, colors, seed, sx = 1.15, sy = 0.62 }: { x: number; y: number; r: number; colors: IslandColors | 'letter'; seed: number; sx?: number; sy?: number }) {
  const w = Math.ceil(r * sx * 1.2 * 2);
  const h = Math.ceil(r * sy * 1.2 * 2) + 14;
  const { top, edge } = colors === 'letter' ? LETTER_ISLAND : colors;
  return (
    <Svg pointerEvents="none" width={w} height={h} style={{ position: 'absolute', left: x - w / 2, top: y - h / 2 + 6 }}>
      <Path d={blob(w / 2, h / 2 + 4, r, seed, sx, sy)} fill={edge} />
      <Path d={blob(w / 2, h / 2 - 4, r, seed, sx, sy)} fill={top} />
    </Svg>
  );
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

/**
 * The way from one island to the next: a soft road with a dashed white middle line, gold where the learner walked and
 * sand ahead. It leaves under the title and stars and arrives just above the next tile, so it never runs through text.
 * One faint figure sits in the empty side of the gap.
 */
export function RoadGap({ from, to, gold, seed, width }: { from: RoadPoint; to: RoadPoint; gold: boolean; seed: number; width: number }) {
  const h = to.y - from.y;
  const ay = from.letter ? LEAVE_LETTER : LEAVE_STEP;
  const by = h - (to.letter ? ARRIVE_LETTER : ARRIVE_STEP);
  const mid = (ay + by) / 2;
  const d = `M ${from.x} ${ay} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${by}`;
  const midX = (from.x + to.x) / 2;
  const decoX = midX < width / 2 ? width - 34 : 34;
  return (
    <Svg pointerEvents="none" width={width} height={h} style={{ position: 'absolute', left: 0, top: from.y }}>
      <Decor kind={seed % 6} x={decoX} y={mid} />
      <Path d={d} fill="none" stroke={gold ? '#F3C66B' : '#E3DAD0'} strokeWidth={30} strokeLinecap="round" />
      <Path d={d} fill="none" stroke={gold ? '#FFE3A3' : '#EFE8E0'} strokeWidth={22} strokeLinecap="round" />
      <Path d={d} fill="none" stroke="#FFFFFF" strokeWidth={3.5} strokeDasharray="10 12" strokeLinecap="round" opacity={0.95} />
    </Svg>
  );
}

export type UnitTab = { unit: PathUnit; cover: FlatStep | undefined; state: 'done' | 'open' | 'locked'; passed: number; total: number };
const TAB_W = 156;
const TAB_GAP = 8;

/**
 * The level's units as a row of small cards under the head: cover picture, "Ünite n", title and a thin progress bar
 * (a gold tick when done, a lock while locked). The open unit wears a black edge; a tap opens another unit's road.
 * The row keeps the open unit in view.
 */
export function UnitStrip({ tabs, openId, onPick }: { tabs: UnitTab[]; openId: string; onPick: (unitId: string) => void }) {
  const ref = useRef<ScrollView>(null);
  const at = Math.max(0, tabs.findIndex((tab) => tab.unit.id === openId));
  useEffect(() => {
    const id = setTimeout(() => ref.current?.scrollTo({ x: Math.max(0, at * (TAB_W + TAB_GAP) - 40), animated: true }), 60);
    return () => clearTimeout(id);
  }, [at]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {tabs.map(({ unit, cover, state, passed, total }) => {
        const open = unit.id === openId;
        const locked = state === 'locked';
        const art = cover ? stepArt(cover) : undefined;
        return (
          <Pressable
            key={unit.id}
            onPress={() => onPick(unit.id)}
            style={({ pressed }) => [styles.tab, open && styles.tabOpen, locked && !open && styles.tabLocked, pressed && styles.pressed]}
            accessibilityRole="tab"
            accessibilityState={{ selected: open }}
            accessibilityLabel={`${t("Ünite {{n}}", { n: unit.number })}: ${loc(unit.title)}`}
          >
            <View style={styles.tabCover}>
              <Image source={art ?? mivoHomeImages.lessonGuide} blurRadius={locked && art ? 5 : 0} style={[styles.tabCoverImg, locked && { opacity: 0.6 }]} resizeMode="cover" />
              {state === 'done' ? (
                <View style={styles.tabBadge}>
                  <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                </View>
              ) : locked ? (
                <View style={[styles.tabBadge, { backgroundColor: '#FFFFFF' }]}>
                  <Ionicons name="lock-closed" size={10} color={INK} />
                </View>
              ) : null}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={styles.tabKicker}>{t("Ünite {{n}}", { n: unit.number })}</Text>
              <Text style={[styles.tabTitle, locked && !open && { color: MUTED }]} numberOfLines={1}>
                {loc(unit.title)}
              </Text>
              <View style={styles.tabBar}>
                <View style={[styles.tabBarFill, { width: `${total ? Math.round((passed / total) * 100) : 0}%` }]} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** At the end of a unit's road: the way on to the next unit (open, or locked until this one is done). */
export function NextUnitButton({ unit, locked, onPress }: { unit: PathUnit; locked: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.next, locked && styles.nextLocked, pressed && styles.pressed]} accessibilityRole="button">
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.nextKicker, locked && { color: MUTED }]}>{locked ? t("Ünite bitince açılır") : t("Sonraki ünite")}</Text>
        <Text style={[styles.nextTitle, locked && { color: INK }]} numberOfLines={1}>
          {t("Ünite {{n}}", { n: unit.number })} · {loc(unit.title)}
        </Text>
      </View>
      <View style={[styles.nextArrow, locked && { backgroundColor: '#F5F5F7' }]}>
        <Ionicons name={locked ? 'lock-closed' : 'arrow-forward'} size={16} color={locked ? '#9A9AA0' : INK} />
      </View>
    </Pressable>
  );
}

/** The next step's tile breathes: a soft lavender halo behind it. */
function Halo({ size, still, rotate, color }: { size: number; still: boolean; rotate: string; color: string }) {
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
        backgroundColor: color,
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
  const r = islandR(size);
  const colors = locked ? LOCKED_ISLAND : PALETTE[f.index % PALETTE.length];
  const rotate = f.index % 2 ? '-3deg' : '3deg';
  const edge = open || (isNext && !locked);
  return (
    <>
      <IslandBase x={x} y={y + islandDy(size)} r={r} colors={colors} seed={f.index * 1.7} sx={ISLAND_SX} sy={ISLAND_SY} />
      <View style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, transform: [{ rotate }] }}>
        {isNext && !locked ? <Halo size={size} still={still} rotate="0deg" color={colors.edge} /> : null}
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${stepTitle(s)}. ${t("{{n}} / 3 yıldız", { n: stars })}`}
          accessibilityState={{ disabled: locked, selected: open }}
          // Shadow on this view, rounded clip on the inner one (Android can draw a view with both blank).
          style={({ pressed }) => [styles.tile, { borderRadius: big ? 40 : 36 }, edge && styles.tileEdge, pressed && !locked && styles.pressed]}
        >
          <View style={[styles.tileClip, { width: inner, height: inner, borderRadius: big ? 33 : 30, backgroundColor: locked ? '#ECEEF2' : '#FFF0EA' }]}>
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
      <View pointerEvents="none" style={{ position: 'absolute', left: x - 90, width: 180, top: y + labelTop(size), alignItems: 'center', gap: 5 }}>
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
  title: { fontFamily: fonts.headingSemiBold, fontSize: 15, lineHeight: 19, color: INK, textAlign: 'center' },
  titleBig: { fontFamily: fonts.headingBold, fontSize: 16, lineHeight: 20 },
  pressed: { transform: [{ scale: 0.97 }] },
  strip: { paddingHorizontal: 20, gap: TAB_GAP, paddingVertical: 4 },
  tab: {
    width: TAB_W,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tabOpen: { borderColor: INK },
  tabLocked: { backgroundColor: 'rgba(255,255,255,0.55)' },
  tabCover: { width: 44, height: 44 },
  tabCoverImg: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF0EA' },
  tabBadge: { position: 'absolute', right: -4, top: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  tabKicker: { fontFamily: fonts.headingSemiBold, fontSize: 10, letterSpacing: 1, color: MUTED, textTransform: 'uppercase' },
  tabTitle: { fontFamily: fonts.headingBold, fontSize: 13, color: INK },
  tabBar: { height: 4, borderRadius: 2, backgroundColor: '#ECECF0', overflow: 'hidden' },
  tabBarFill: { height: 4, borderRadius: 2, backgroundColor: GOLD },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 68,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 34,
    backgroundColor: INK,
  },
  nextLocked: { backgroundColor: '#FFFFFF' },
  nextKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 0.8, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase' },
  nextTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
  nextArrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
