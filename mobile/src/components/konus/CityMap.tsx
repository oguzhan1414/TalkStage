import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Image, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { MAP_ART_H, MAP_ART_W, type MapDistrict, type MapPlace } from '../../data/konusMap';
import { t } from '../../i18n';
import type { SceneAccess } from '../../lib/sceneProgress';
import { stageTitle } from '../../lib/stages';
import { fonts } from '../../theme/tokens';

const PIN = 54;
/** The drawn maps end in grass and start in pale ground: each district fades in from the one above. */
const SEAM = 140;
const GRASS = 'rgb(203,216,166)';

/** The district without its drawn map: soft ground, roads, a river and a block under every place. */
function PlaceholderCity({ district }: { district: MapDistrict }) {
  const W = MAP_ART_W;
  const H = MAP_ART_H;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
      <Rect width={W} height={H} fill="#EEF1E8" />
      <Path d={`M-20 ${H * 0.33} H ${W + 20} M -20 ${H * 0.55} H ${W + 20} M ${W * 0.33} ${H * 0.12} V ${H * 0.76} M ${W * 0.68} ${H * 0.12} V ${H * 0.76}`} stroke="#FFFFFF" strokeWidth={40} />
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

export type CityScrollHandle = { scrollToDistrict: (index: number) => void };

/**
 * The whole city as one map that scrolls down: Merkez, then Liman, then Üniversite, each drawn district at the
 * screen's width with a pin on the roof of every place. A sign marks where a district starts; a district whose
 * places are all locked lies under a fog that says how it opens. Reports which district is on screen.
 */
export const CityScroll = forwardRef<
  CityScrollHandle,
  {
    districts: MapDistrict[];
    coverOf: (sceneId: string) => number | undefined;
    starsOf: (sceneId: string) => number;
    accessOf: (sceneId: string) => SceneAccess;
    foggedOf: (district: MapDistrict) => boolean;
    fogNoteOf: (district: MapDistrict) => string;
    onPlace: (place: MapPlace) => void;
    onDistrictInView: (index: number) => void;
    topInset: number;
    bottomInset: number;
  }
>(function CityScroll({ districts, coverOf, starsOf, accessOf, foggedOf, fogNoteOf, onPlace, onDistrictInView, topInset, bottomInset }, ref) {
  const { width: W } = useWindowDimensions();
  const H = Math.round((W * MAP_ART_H) / MAP_ART_W);
  const scrollRef = useRef<ScrollView>(null);
  // Each district starts SEAM px above the end of the previous one (the fade overlaps it).
  const startOf = (i: number) => topInset + i * (H - SEAM);
  const lastInView = useRef(0);
  useImperativeHandle(ref, () => ({
    scrollToDistrict: (i: number) => scrollRef.current?.scrollTo({ y: Math.max(0, startOf(i) - (i === 0 ? topInset : 60)), animated: true }),
  }));
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const mid = e.nativeEvent.contentOffset.y + e.nativeEvent.layoutMeasurement.height * 0.45;
    let i = 0;
    for (let k = 0; k < districts.length; k += 1) if (mid >= startOf(k)) i = k;
    if (i !== lastInView.current) {
      lastInView.current = i;
      onDistrictInView(i);
    }
  };
  const totalH = topInset + districts.length * H - (districts.length - 1) * SEAM + bottomInset;
  return (
    <ScrollView ref={scrollRef} style={StyleSheet.absoluteFill} contentContainerStyle={{ height: totalH, backgroundColor: GRASS }} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={64}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: topInset + 20, backgroundColor: 'rgb(235,237,227)' }} />
      {districts.map((d, i) => {
        const fogged = foggedOf(d);
        return (
          <View key={d.id} style={{ position: 'absolute', left: 0, top: startOf(i), width: W, height: H }}>
            {d.art ? <Image source={d.art} style={{ width: W, height: H }} resizeMode="cover" /> : <PlaceholderCity district={d} />}
            {i > 0 ? <LinearGradient pointerEvents="none" colors={[GRASS, 'rgba(203,216,166,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: SEAM }} /> : null}
            {/* Where the district starts */}
            {i > 0 ? (
              <View pointerEvents="none" style={[styles.sign, { top: SEAM * 0.35, left: (W - 168) / 2 }]}>
                <Text style={styles.signTitle}>{d.title()}</Text>
                <Text style={styles.signSub}>{stageTitle(d.stage)}</Text>
              </View>
            ) : null}
            {d.places.map((p) => (
              <View key={p.sceneId} style={{ position: 'absolute', left: (p.x / 100) * W - 40, top: (p.y / 100) * H - PIN - 6 }}>
                <Pin place={p} cover={coverOf(p.sceneId)} stars={starsOf(p.sceneId)} access={accessOf(p.sceneId)} onPress={() => onPlace(p)} />
              </View>
            ))}
            {fogged ? (
              <View style={[styles.fog, { top: i > 0 ? SEAM * 0.9 : 0 }]} pointerEvents="box-none">
                <View style={styles.fogCard}>
                  <Text style={styles.fogIcon}>🌫️</Text>
                  <Text style={styles.fogTitle}>{t("{{name}} sisli", { name: d.title() })}</Text>
                  <Text style={styles.fogText}>{fogNoteOf(d)}</Text>
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
});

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
  sign: {
    position: 'absolute',
    width: 168,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  signTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: '#111111' },
  signSub: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1, color: '#8A8A90', textTransform: 'uppercase' },
  fog: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(238,241,232,0.8)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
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
