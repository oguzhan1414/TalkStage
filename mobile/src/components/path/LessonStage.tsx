import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { partBadgeImages } from '../../assets/images';
import { t } from '../../i18n';
import { haptics } from '../../lib/haptics';
import { subscribeMivo } from '../../lib/mivoBus';
import { playSfx } from '../../lib/sfx';
import { fonts } from '../../theme/tokens';

/**
 * The lesson's stage effects, drawn over the whole lesson screen:
 * - PartStage: a full-screen opening for each part in the part's own colour (words indigo, grammar teal,
 *   practice coral), with the part badge on pulsing rings. It moves on by itself; a tap moves on at once.
 * - RewardLayer: a "+1" with sparkles that flies up towards the progress strip on every right answer.
 * - ComboToast: a pill that drops in from the top at 3, 5, 8, ... right answers in a row.
 */

const PART_THEME: { colors: [string, string]; ring: string }[] = [
  { colors: ['#4F46E5', '#8B5CF6'], ring: 'rgba(255,255,255,0.16)' },
  { colors: ['#0F9F8F', '#0EA5E9'], ring: 'rgba(255,255,255,0.16)' },
  { colors: ['#F43F5E', '#FB923C'], ring: 'rgba(255,255,255,0.18)' },
];

export function PartStage({ part, minutes, onGo }: { part: number; minutes: number; onGo: () => void }) {
  const enter = useRef(new Animated.Value(0)).current;
  const leave = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const offsets = useRef([0, 0.33, 0.66].map((d) => new Animated.Value(d))).current;
  const gone = useRef(false);

  const go = () => {
    if (gone.current) return;
    gone.current = true;
    Animated.timing(leave, { toValue: 1, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onGo());
  };

  useEffect(() => {
    playSfx('star');
    haptics.light();
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    const id = setTimeout(go, 1900);
    return () => {
      clearTimeout(id);
      loop.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const theme = PART_THEME[part] ?? PART_THEME[0];
  const titles = [t("Yeni kelimeler"), t("Yeni dil bilgisi"), t("Pratik zamanı")];
  const lines = [
    t("Resimlerle tanış, dinle, yaz."),
    t("Kuralı gör, kalıbı tamamla, cümle kur."),
    t("Hikâyeyi oku, dinle ve Mivo'yla konuş."),
  ];
  const ring = (i: number) => {
    const p = Animated.modulo(Animated.add(pulse, offsets[i]), 1);
    return {
      opacity: p.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.9, 0.25, 0] }),
      transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.9] }) }],
    };
  };

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.stage,
        {
          opacity: Animated.multiply(enter.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })),
          transform: [{ scale: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
        },
      ]}
    >
      <Pressable onPress={go} style={styles.stagePress} accessibilityRole="button" accessibilityLabel={titles[part]}>
        <LinearGradient colors={theme.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.badgeArea}>
          {[0, 1, 2].map((i) => (
            <Animated.View key={i} style={[styles.ring, { borderColor: theme.ring }, ring(i)]} />
          ))}
          <Animated.View
            style={[
              styles.badgeDisc,
              {
                transform: [
                  { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  { rotate: enter.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '0deg'] }) },
                ],
              },
            ]}
          >
            <Image source={partBadgeImages.gold[part]} style={styles.badgeImg} resizeMode="contain" />
          </Animated.View>
        </View>
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: enter,
            transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          }}
        >
          <Text style={styles.kicker}>{t("Kısım {{n}}/3 · ~{{m}} dk", { n: part + 1, m: minutes })}</Text>
          <Text style={styles.title}>{titles[part]}</Text>
          <Text style={styles.line}>{lines[part]}</Text>
        </Animated.View>
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, i < part && styles.dotDone, i === part && styles.dotNow]} />
          ))}
        </View>
      </Pressable>
    </Animated.View>
  );
}

type Burst = { id: number; x: number };

/** "+1" bursts on right answers (lib/mivoBus "correct"), rising towards the progress strip. */
export function RewardLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  useEffect(
    () =>
      subscribeMivo((s) => {
        if (s !== 'correct') return;
        const id = Date.now() + Math.random();
        setBursts((b) => [...b.slice(-3), { id, x: (Math.random() - 0.5) * 80 }]);
      }),
    []
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((b) => (
        <PlusOne key={b.id} x={b.x} onDone={() => setBursts((all) => all.filter((o) => o.id !== b.id))} />
      ))}
    </View>
  );
}

function PlusOne({ x, onDone }: { x: number; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={[
        styles.plus,
        {
          opacity: v.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: x },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -260] }) },
            { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.5, 1.15, 0.8] }) },
          ],
        },
      ]}
    >
      <Ionicons name="sparkles" size={16} color="#FFC531" />
      <Text style={styles.plusText}>+1</Text>
    </Animated.View>
  );
}

/** A streak pill that drops in from the top for a moment. `combo` changes (a new key) to show it again. */
export function ComboToast({ combo }: { combo: { n: number; key: number } | null }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!combo) return;
    v.setValue(0);
    Animated.sequence([
      Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
      Animated.delay(1100),
      Animated.timing(v, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combo?.key]);
  if (!combo) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.combo,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
          ],
        },
      ]}
    >
      <LinearGradient colors={['#FB923C', '#F43F5E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.comboFill}>
        <Ionicons name="flame" size={18} color="#FFFFFF" />
        <Text style={styles.comboText}>{t("{{n}} doğru üst üste!", { n: combo.n })}</Text>
      </LinearGradient>
    </Animated.View>
  );
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const MIVO_FACE = require('../../../assets/images/companion/mivo/mivo_face.webp');

/**
 * The "map moment" before each part: the lesson's three stops appear in the middle of the screen, the line flows
 * from the stop just finished to the one that starts, Mivo hops onto it and says what this part gives you; then the
 * whole map flies up into the progress strip and the part begins. One continuous move instead of a separate page.
 */
export function MapMoment({
  part,
  names,
  minutes,
  gain,
  onGo,
}: {
  part: number;
  names: string[];
  minutes: number;
  /** What the learner can do after this part (one short line). */
  gain: string;
  onGo: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const enter = useRef(new Animated.Value(0)).current;
  const flow = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const gone = useRef(false);

  const xs = [0.18, 0.5, 0.82].map((f) => width * f);
  const from = Math.max(0, part - 1);
  const segW = xs[1] - xs[0];
  // Mivo starts on the stop just finished and hops to the one that starts (from the first stop on part 1).
  const mivoStart = useRef(new Animated.Value(xs[from] - 26)).current;
  const mivoJump = useRef(new Animated.Value(0)).current;

  const go = () => {
    if (gone.current) return;
    gone.current = true;
    Animated.timing(fly, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onGo());
  };

  useEffect(() => {
    haptics.light();
    mivoJump.setValue(part === 0 ? 0 : xs[part] - xs[from]);
    Animated.sequence([
      Animated.spring(enter, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }),
      Animated.timing(flow, { toValue: 1, duration: part === 0 ? 1 : 520, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
    ]).start(() => playSfx('star'));
    const id = setTimeout(go, 2600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mivoX = Animated.add(mivoStart, Animated.multiply(hop, mivoJump));
  const mivoArc = hop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -46, 0] });

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.map,
        {
          opacity: Animated.multiply(enter, fly.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.6, 0] })),
          transform: [
            { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.42] }) },
            { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) },
          ],
        },
      ]}
    >
      <Pressable style={styles.mapPress} onPress={go} accessibilityRole="button" accessibilityLabel={names[part]}>
        <Animated.Text style={[styles.mapKicker, { opacity: enter }]}>{t("Kısım {{n}}/3 · ~{{m}} dk", { n: part + 1, m: minutes })}</Animated.Text>

        <View style={[styles.track, { width }]}>
          <View style={[styles.mapLine, { left: xs[0], width: xs[2] - xs[0] }]} />
          {from > 0 ? <View style={[styles.mapLineDone, { left: xs[0], width: segW * from }]} /> : null}
          {part > 0 ? (
            <Animated.View
              style={[styles.mapLineDone, { left: xs[from], width: segW, transform: [{ translateX: -segW / 2 }, { scaleX: flow }, { translateX: segW / 2 }] }]}
            />
          ) : null}
          {[0, 1, 2].map((i) => {
            const done = i < part;
            const now = i === part;
            const pop = now ? hop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1.18, 1] }) : 1;
            return (
              <Animated.View key={i} style={[styles.stop, { left: xs[i] - 36, transform: [{ scale: pop }] }, now && styles.stopNow, done && styles.stopDone]}>
                <Image source={done || now ? partBadgeImages.gold[i] : partBadgeImages.grey[i]} style={styles.stopImg} resizeMode="contain" />
              </Animated.View>
            );
          })}
          <Animated.View style={[styles.mapMivo, { transform: [{ translateX: mivoX }, { translateY: mivoArc }] }]}>
            <Image source={MIVO_FACE} style={{ width: 52, height: 52 }} resizeMode="contain" />
          </Animated.View>
          <View style={[styles.labels, { width }]}>
            {[0, 1, 2].map((i) => (
              <Text key={i} style={[styles.stopName, { left: xs[i] - 50 }, i === part && styles.stopNameNow]} numberOfLines={1}>
                {names[i]}
              </Text>
            ))}
          </View>
        </View>

        <Animated.View style={[styles.gain, { opacity: hop, transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
          <Ionicons name="sparkles" size={18} color="#6366F1" />
          <Text style={styles.gainText}>{gain}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** Mivo slides up from the bottom corner for a moment with a short cheer, then slips away. */
export function MivoCheer({ cheer }: { cheer: { text: string; key: number } | null }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!cheer) return;
    v.setValue(0);
    Animated.sequence([
      Animated.spring(v, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true }),
      Animated.delay(1500),
      Animated.timing(v, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheer?.key]);
  if (!cheer) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.cheer,
        {
          opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '0deg'] }) },
          ],
        },
      ]}
    >
      <Image source={MIVO_FACE} style={{ width: 64, height: 64 }} resizeMode="contain" />
      <View style={styles.cheerBubble}>
        <Text style={styles.cheerText}>{cheer.text}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  map: { zIndex: 20, backgroundColor: '#F6F5FD' },
  mapPress: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 34 },
  mapKicker: { fontFamily: fonts.headingBold, fontSize: 13, letterSpacing: 1.4, color: '#6366F1', textTransform: 'uppercase' },
  track: { height: 150 },
  mapLine: { position: 'absolute', top: 70, height: 6, borderRadius: 3, backgroundColor: '#E4E1F5' },
  mapLineDone: { position: 'absolute', top: 70, height: 6, borderRadius: 3, backgroundColor: '#8B5CF6' },
  stop: {
    position: 'absolute',
    top: 37,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#E7E4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNow: { borderColor: '#A5B4FC', borderBottomColor: '#6366F1' },
  stopDone: { borderColor: '#C4B5FD' },
  stopImg: { width: 52, height: 52 },
  mapMivo: { position: 'absolute', top: -22, left: 0 },
  labels: { position: 'absolute', top: 122, height: 24 },
  stopName: { position: 'absolute', width: 100, textAlign: 'center', fontFamily: fonts.headingBold, fontSize: 13.5, color: '#9A97B8' },
  stopNameNow: { color: '#1E1B4B' },
  gain: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 28, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E7E4F6' },
  gainText: { flexShrink: 1, fontFamily: fonts.headingSemiBold, fontSize: 15.5, lineHeight: 21, color: '#2E2A55' },
  cheer: { position: 'absolute', left: 14, bottom: 110, flexDirection: 'row', alignItems: 'flex-end', gap: 6, zIndex: 16 },
  cheerBubble: { maxWidth: 220, backgroundColor: '#FFFFFF', borderRadius: 18, borderBottomLeftRadius: 4, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1.5, borderColor: '#E7E4F6', marginBottom: 30, shadowColor: '#1E1B4B', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cheerText: { fontFamily: fonts.headingSemiBold, fontSize: 14.5, color: '#2E2A55' },
  stage: { zIndex: 20 },
  stagePress: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 32 },
  badgeArea: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 168, height: 168, borderRadius: 84, borderWidth: 3 },
  badgeDisc: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1B4B',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  badgeImg: { width: 108, height: 108 },
  kicker: { fontFamily: fonts.headingBold, fontSize: 13, letterSpacing: 1.4, color: 'rgba(255,255,255,0.82)', textTransform: 'uppercase' },
  title: { fontFamily: fonts.headingBold, fontSize: 34, lineHeight: 40, color: '#FFFFFF', textAlign: 'center', marginTop: 8 },
  line: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 24, color: 'rgba(255,255,255,0.88)', textAlign: 'center', marginTop: 8 },
  dots: { position: 'absolute', bottom: 56, flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotDone: { backgroundColor: 'rgba(255,255,255,0.75)' },
  dotNow: { width: 28, backgroundColor: '#FFFFFF' },
  plus: {
    position: 'absolute',
    bottom: '38%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FDE68A',
    shadowColor: '#1E1B4B',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  plusText: { fontFamily: fonts.headingBold, fontSize: 17, color: '#B45309' },
  combo: { position: 'absolute', top: 58, alignSelf: 'center', zIndex: 15 },
  comboFill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  comboText: { fontFamily: fonts.headingBold, fontSize: 15.5, color: '#FFFFFF' },
});
