import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient as SvgGradient, RadialGradient, Stop } from 'react-native-svg';

import { mivoHomeImages } from '../../assets/images';
import { t } from '../../i18n';
import { fonts } from '../../theme/tokens';

const AVATAR = 104;
const RING = 7;
const RING_R = AVATAR / 2 + RING + 2;
const RING_BOX = (RING_R + RING) * 2;

/** The four tab colours, as soft light that pools in the hero's corners. */
const GLOWS = [
  { id: 'peach', color: '#FFC9A3', cx: 12, cy: 8, rx: 58, ry: 42 },
  { id: 'lav', color: '#C9BBFF', cx: 92, cy: 14, rx: 56, ry: 46 },
  { id: 'mint', color: '#BDEBD2', cx: 4, cy: 96, rx: 56, ry: 40 },
  { id: 'sky', color: '#BBDCFF', cx: 96, cy: 92, rx: 60, ry: 44 },
];

export type HeroStat = { value: number | string; label: string; color: string };

/**
 * The top of the profile: light pooling in from the four tab colours on a warm white, the learner's avatar inside a
 * gold ring that fills with their friendship with Mivo, their name large, the level and the plan under it, and four
 * numbers on a white strip at the bottom (a tap opens "Gelişimim").
 */
export function ProfileHero({
  avatar,
  avatarTint,
  name,
  sub,
  isPro,
  friendship,
  stats,
  onAvatar,
  onName,
  onFriend,
  onStats,
}: {
  avatar: ImageSourcePropType;
  avatarTint: string;
  name: string;
  sub: string;
  isPro: boolean;
  friendship: { level: number; name: string; progress: number };
  stats: HeroStat[];
  onAvatar: () => void;
  onName: () => void;
  onFriend: () => void;
  onStats: () => void;
}) {
  const circ = 2 * Math.PI * RING_R;
  const filled = Math.max(0.04, Math.min(1, friendship.progress));
  return (
    <View style={styles.hero}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {GLOWS.map((g) => (
            <RadialGradient key={g.id} id={g.id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={g.color} stopOpacity={0.85} />
              <Stop offset="1" stopColor={g.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {GLOWS.map((g) => (
          <Ellipse key={g.id} cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} fill={`url(#${g.id})`} />
        ))}
      </Svg>

      <View style={styles.topRow}>
        <View style={[styles.plan, isPro && styles.planPro]}>
          {isPro ? <Ionicons name="diamond" size={11} color="#6B4500" /> : null}
          <Text style={[styles.planText, isPro && { color: '#6B4500' }]}>{isPro ? 'PRO' : t("Ücretsiz")}</Text>
        </View>
        <Pressable onPress={onFriend} style={styles.friend} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Mivo ile dostluk")}>
          <Image source={mivoHomeImages.fab} style={styles.friendFace} resizeMode="cover" />
          <Text style={styles.friendText}>{t("Sv. {{n}}", { n: friendship.level })}</Text>
        </Pressable>
      </View>

      <Pressable onPress={onAvatar} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel={t("Avatarını değiştir")}>
        <Svg width={RING_BOX} height={RING_BOX} style={StyleSheet.absoluteFill}>
          <Defs>
            <SvgGradient id="gold" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFD66B" />
              <Stop offset="1" stopColor="#F2A100" />
            </SvgGradient>
          </Defs>
          <Circle cx={RING_BOX / 2} cy={RING_BOX / 2} r={RING_R} stroke="rgba(255,255,255,0.85)" strokeWidth={RING} fill="none" />
          <Circle
            cx={RING_BOX / 2}
            cy={RING_BOX / 2}
            r={RING_R}
            stroke="url(#gold)"
            strokeWidth={RING}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circ * filled} ${circ}`}
            transform={`rotate(-90 ${RING_BOX / 2} ${RING_BOX / 2})`}
          />
        </Svg>
        <View style={[styles.avatarDisc, { backgroundColor: avatarTint }]}>
          <Image source={avatar} style={styles.avatar} resizeMode="cover" />
        </View>
        <View style={styles.edit}>
          <Ionicons name="pencil" size={12} color="#FFFFFF" />
        </View>
      </Pressable>

      <Pressable onPress={onName} style={styles.nameRow} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Adını düzenle")}>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {name}
        </Text>
      </Pressable>
      <Text style={styles.sub} numberOfLines={1}>
        {sub}
      </Text>
      <Pressable onPress={onFriend} hitSlop={6} accessibilityRole="button">
        <Text style={styles.friendLine} numberOfLines={1}>
          {t("Mivo ile dostluk · {{name}}", { name: friendship.name })}
        </Text>
      </Pressable>

      <Pressable onPress={onStats} style={({ pressed }) => [styles.stats, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={t("Gelişimim")}>
        {stats.map((s, i) => (
          <View key={s.label} style={[styles.stat, i > 0 && styles.statSep]}>
            <Text style={[styles.statValue, { color: s.color }]} numberOfLines={1} adjustsFontSizeToFit>
              {s.value}
            </Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              {s.label}
            </Text>
          </View>
        ))}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#FFFCF7',
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.05)',
  },
  topRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.8)' },
  planPro: { backgroundColor: '#FFD15C' },
  planText: { fontFamily: fonts.headingBold, fontSize: 11.5, letterSpacing: 0.8, color: '#4A4A4F' },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 3, paddingRight: 11, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.8)' },
  friendFace: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#ECE7FF' },
  friendText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#111111' },

  avatarWrap: { width: RING_BOX, height: RING_BOX, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  avatarDisc: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { width: AVATAR - 8, height: AVATAR - 8, borderRadius: (AVATAR - 8) / 2 },
  edit: {
    position: 'absolute',
    right: RING + 6,
    bottom: RING + 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#111111',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { maxWidth: '90%', marginTop: 4 },
  name: { fontFamily: fonts.headingBold, fontSize: 32, lineHeight: 38, letterSpacing: -1, color: '#111111', textAlign: 'center' },
  sub: { fontFamily: fonts.headingSemiBold, fontSize: 13.5, color: '#4A4A4F', marginTop: 2 },
  friendLine: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#8A6400', marginTop: 4 },

  stats: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    shadowColor: '#5B3FD0',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statSep: { borderLeftWidth: 1, borderLeftColor: '#F0EEF2' },
  statValue: { fontFamily: fonts.headingBold, fontSize: 21, lineHeight: 26 },
  statLabel: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: '#8A8A90' },
});
