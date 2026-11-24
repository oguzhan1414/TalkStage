import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { CAST } from '../../assets/cast';
import { loc, type PathUnit } from '../../data/path';
import { t } from '../../i18n';
import { fonts } from '../../theme/tokens';

const STUB_W = 96;
const NOTCH = 22;
const FLOOR = '#FFFFFF';

/** The unit's main cast (only the six with a face), most lines first, at most three. */
function unitCast(unit: PathUnit) {
  const count = new Map<string, number>();
  for (const s of unit.steps) {
    if (s.kind !== 'reading') continue;
    for (const line of s.episode.sentences) {
      const who = line.speaker;
      if (who && CAST[who]?.face) count.set(who, (count.get(who) ?? 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => CAST[name]);
}

/**
 * Today's unit card as a ticket: the lavender body with the story, the unit title and the faces of the unit's cast,
 * a dashed tear line, and a white stub with the unit number and its stars. A tap shows all units.
 */
export function UnitTicket({ unit, levelId, storyTitle, stars, maxStars, open, onPress }: {
  unit: PathUnit;
  levelId: string;
  storyTitle: string;
  stars: number;
  maxStars: number;
  open: boolean;
  onPress: () => void;
}) {
  const cast = useMemo(() => unitCast(unit), [unit]);
  const names =
    cast.length === 3
      ? t("{{a}}, {{b}} ve {{c}}", { a: cast[0].name, b: cast[1].name, c: cast[2].name })
      : cast.length === 2
        ? t("{{a}} ve {{b}}", { a: cast[0].name, b: cast[1].name })
        : cast[0]?.name ?? '';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${t("Ünite {{n}}", { n: unit.number })}: ${loc(unit.title)}`}
      accessibilityState={{ expanded: open }}
    >
      <View style={styles.bodyShadow}>
        <LinearGradient colors={['#9B7BFF', '#6E4FE8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.body}>
          {/* a fine diagonal print, like a ticket's security pattern */}
          <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: 26 }, (_, i) => (
              <Line key={i} x1={i * 16 - 160} y1={0} x2={i * 16} y2={160} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />
            ))}
          </Svg>
          <Text style={styles.kicker} numberOfLines={1}>
            {storyTitle.toLocaleUpperCase()} · {levelId}
          </Text>
          <Text style={styles.title} numberOfLines={2}>
            {loc(unit.title)}
          </Text>
          {cast.length ? (
            <View style={styles.castRow}>
              <View style={styles.faces}>
                {cast.map((c, i) => (
                  <View key={c.name} style={[styles.face, { marginLeft: i ? -10 : 0, backgroundColor: c.color, zIndex: 3 - i }]}>
                    <Image source={c.ticket ?? c.face!} style={styles.faceImg} resizeMode="cover" />
                  </View>
                ))}
              </View>
              <Text style={styles.names} numberOfLines={1}>
                {names}
              </Text>
            </View>
          ) : null}
        </LinearGradient>
      </View>

      <View style={styles.tear}>
        <View style={styles.dash} />
      </View>

      <View style={styles.stub}>
        <Text style={styles.stubLabel}>{t("ÜNİTE")}</Text>
        <Text style={styles.stubNumber}>{String(unit.number).padStart(2, '0')}</Text>
        <View style={styles.stubStars}>
          <Ionicons name="star" size={13} color="#FFC21A" />
          <Text style={styles.stubStarsText}>
            {stars}/{maxStars}
          </Text>
        </View>
        <View style={styles.stubAll}>
          <Text style={styles.stubAllText}>{t("tümü")}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={11} color="#8A8A90" />
        </View>
        {/* the punched notches on the tear line */}
        <View style={[styles.notch, { top: -NOTCH / 2 }]} />
        <View style={[styles.notch, { bottom: -NOTCH / 2 }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', minHeight: 150, marginBottom: 22 },
  pressed: { transform: [{ scale: 0.985 }] },
  bodyShadow: {
    flex: 1,
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: '#6E4FE8',
    shadowColor: '#5B3FD0',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 7,
  },
  body: {
    flex: 1,
    overflow: 'hidden',
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    paddingTop: 18,
    paddingBottom: 16,
    paddingLeft: 20,
    paddingRight: 14,
  },
  kicker: { fontFamily: fonts.headingBold, fontSize: 11, letterSpacing: 1.5, color: 'rgba(255,255,255,0.82)' },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: '#FFFFFF', marginTop: 4 },
  castRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  faces: { flexDirection: 'row' },
  face: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: '#FFFFFF', overflow: 'hidden' },
  faceImg: { width: '100%', height: '100%' },
  names: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, color: 'rgba(255,255,255,0.88)' },
  tear: { width: 3, paddingVertical: 14, zIndex: 2 },
  dash: { flex: 1, borderLeftWidth: 3, borderStyle: 'dashed', borderColor: 'rgba(110,79,232,0.35)' },
  stub: {
    width: STUB_W,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E4DCFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    shadowColor: '#5B3FD0',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  stubLabel: { fontFamily: fonts.bodyMedium, fontSize: 10, letterSpacing: 1.4, color: '#8A8A90' },
  stubNumber: { fontFamily: fonts.headingBold, fontSize: 40, lineHeight: 44, color: '#6E4FE8' },
  stubStars: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  stubStarsText: { fontFamily: fonts.headingBold, fontSize: 12.5, color: '#111111' },
  stubAll: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 3 },
  stubAllText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: '#8A8A90' },
  notch: { position: 'absolute', left: -NOTCH / 2 - 2, width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, backgroundColor: FLOOR },
});
