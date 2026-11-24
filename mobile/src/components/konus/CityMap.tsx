import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { MAP_ART_H, MAP_ART_W, type MapDistrict, type MapPlace } from '../../data/konusMap';
import { t } from '../../i18n';
import type { SceneAccess } from '../../lib/sceneProgress';
import { fonts } from '../../theme/tokens';

const PIN = 54;

/** Where the art lands in a box of this size when it covers it (centred, cropped), so pins follow the drawing. */
function coverFrame(w: number, h: number) {
  const s = Math.max(w / MAP_ART_W, h / MAP_ART_H);
  const dw = MAP_ART_W * s;
  const dh = MAP_ART_H * s;
  return { s, dw, dh, ox: (w - dw) / 2, oy: (h - dh) / 2 };
}

/** The district until its drawn map exists: soft ground, roads, a river and a block under every place. */
function PlaceholderCity({ district }: { district: MapDistrict }) {
  const W = MAP_ART_W;
  const H = MAP_ART_H;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Rect width={W} height={H} fill="#EEF1E8" />
      <Path d={`M-60 ${H * 0.78} C ${W * 0.2} ${H * 0.74}, ${W * 0.42} ${H * 0.83}, ${W * 0.66} ${H * 0.79} S ${W * 0.98} ${H * 0.74}, ${W + 60} ${H * 0.77} L ${W + 60} ${H * 0.88} C ${W * 0.8} ${H * 0.85}, ${W * 0.6} ${H * 0.91}, ${W * 0.4} ${H * 0.89} S ${W * 0.08} ${H * 0.85}, -60 ${H * 0.88} Z`} fill="#CFE3EC" />
      <Rect x={W * 0.64} y={H * 0.12} width={W * 0.32} height={H * 0.07} rx={70} fill="#D7EBCF" />
      <Rect x={W * 0.03} y={H * 0.53} width={W * 0.22} height={H * 0.07} rx={60} fill="#D7EBCF" />
      <Path
        d={`M-20 ${H * 0.33} H ${W + 20} M -20 ${H * 0.55} H ${W + 20} M ${W * 0.33} ${H * 0.12} V ${H * 0.76} M ${W * 0.68} ${H * 0.12} V ${H * 0.76}`}
        stroke="#FFFFFF"
        strokeWidth={40}
      />
      {district.places.map((p) => (
        <Rect key={p.sceneId} x={(p.x / 100) * W - 90} y={(p.y / 100) * H - 70} width={180} height={130} rx={34} fill="#E1E3D9" />
      ))}
    </Svg>
  );
}

function Pin({ place, cover, stars, access, onPress }: { place: MapPlace; cover?: number; stars: number; access: SceneAccess; onPress: () => void }) {
  const locked = access === 'locked';
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.pinWrap, pressed && { transform: [{ scale: 0.95 }] }]} accessibilityRole="button" accessibilityLabel={place.label()}>
      <View style={styles.pinHead}>
        <View style={styles.pinInner}>
          {cover ? (
            <Image source={cover} style={[styles.pinImg, locked && { opacity: 0.55 }]} blurRadius={locked ? 3 : 0} resizeMode="cover" />
          ) : (
            <Text style={styles.pinEmoji}>{place.emoji}</Text>
          )}
        </View>
      </View>
      <View style={styles.pinLabel}>
        <Text style={styles.pinLabelText} numberOfLines={1}>
          {place.label()}
        </Text>
        {locked ? (
          <Text style={styles.pinMeta}>🔒</Text>
        ) : stars > 0 ? (
          <Text style={styles.pinStars}>
            {'★'.repeat(stars)}
            <Text style={{ color: '#D9D9DE' }}>{'★'.repeat(3 - stars)}</Text>
          </Text>
        ) : access === 'hard' ? (
          <Text style={[styles.pinMeta, { color: '#B45309' }]}>{t("zor")}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** "You are here": a soft pulsing dot near the middle of the district. */
function HereDot({ still }: { still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [still, v]);
  return (
    <View pointerEvents="none" style={styles.here}>
      <Animated.View style={[styles.hereHalo, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.4] }) }] }]} />
      <View style={styles.hereDot} />
    </View>
  );
}

/**
 * One district: its map (the drawn art when there is one, otherwise a placeholder city) covering the box, and a pin
 * on every place. A district whose places are all still locked lies under a fog with a short note on how it opens.
 */
export function CityMap({
  district,
  coverOf,
  starsOf,
  accessOf,
  onPlace,
  fogged,
  fogNote,
  still,
}: {
  district: MapDistrict;
  coverOf: (sceneId: string) => number | undefined;
  starsOf: (sceneId: string) => number;
  accessOf: (sceneId: string) => SceneAccess;
  onPlace: (place: MapPlace) => void;
  fogged: boolean;
  fogNote: string;
  still: boolean;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const f = coverFrame(box.w, box.h);
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      {district.art ? <Image source={district.art} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <PlaceholderCity district={district} />}
      {box.w > 0
        ? district.places.map((p) => (
            <View key={p.sceneId} style={{ position: 'absolute', left: f.ox + (p.x / 100) * f.dw - 40, top: f.oy + (p.y / 100) * f.dh - PIN - 6 }}>
              <Pin place={p} cover={coverOf(p.sceneId)} stars={starsOf(p.sceneId)} access={accessOf(p.sceneId)} onPress={() => onPlace(p)} />
            </View>
          ))
        : null}
      {box.w > 0 && !fogged ? (
        <View style={{ position: 'absolute', left: f.ox + 0.5 * f.dw - 9, top: f.oy + 0.47 * f.dh - 9 }}>
          <HereDot still={still} />
        </View>
      ) : null}
      {fogged ? (
        <View style={styles.fog} pointerEvents="box-none">
          <View style={styles.fogCard}>
            <Text style={styles.fogIcon}>🌫️</Text>
            <Text style={styles.fogTitle}>{t("{{name}} sisli", { name: district.title() })}</Text>
            <Text style={styles.fogText}>{fogNote}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pinWrap: { width: 80, alignItems: 'center' },
  pinHead: {
    width: PIN,
    height: PIN,
    borderTopLeftRadius: PIN / 2,
    borderTopRightRadius: PIN / 2,
    borderBottomRightRadius: PIN / 2,
    borderBottomLeftRadius: 6,
    transform: [{ rotate: '-45deg' }],
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  pinInner: { width: PIN - 8, height: PIN - 8, borderRadius: (PIN - 8) / 2, overflow: 'hidden', transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F5F7' },
  pinImg: { width: PIN - 8, height: PIN - 8 },
  pinEmoji: { fontSize: 22 },
  pinLabel: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: 96,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pinLabelText: { flexShrink: 1, fontFamily: fonts.headingBold, fontSize: 10.5, color: '#111111' },
  pinStars: { fontSize: 9, color: '#F5A300' },
  pinMeta: { fontFamily: fonts.headingSemiBold, fontSize: 9.5, color: '#6B6B6B' },
  here: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  hereHalo: { position: 'absolute', width: 34, height: 34, borderRadius: 17, backgroundColor: '#8B6CF0' },
  hereDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#8B6CF0', borderWidth: 3, borderColor: '#FFFFFF' },
  fog: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(238,241,232,0.78)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  fogCard: {
    alignItems: 'center',
    gap: 6,
    padding: 20,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  fogIcon: { fontSize: 32 },
  fogTitle: { fontFamily: fonts.headingBold, fontSize: 19, color: '#111111' },
  fogText: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 20, color: '#6B6B6B', textAlign: 'center' },
});
