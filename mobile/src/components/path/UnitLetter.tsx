import Ionicons from '@expo/vector-icons/Ionicons';
import LottieView from 'lottie-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mivoHomeImages } from '../../assets/images';
import { lottieAnims } from '../../assets/lottie';
import { loc, type PathUnit } from '../../data/path';
import { t } from '../../i18n';
import { haptics } from '../../lib/haptics';
import { usePathVoice } from '../../lib/pathVoice';
import { playSfx } from '../../lib/sfx';
import { fonts } from '../../theme/tokens';
import { LT } from './lessonTheme';

/** What a finished unit's letter says: real sentences from its episodes and real counts, nothing made up. */
export type LetterContent = {
  unitTitle: string;
  nextTitle: string;
  sentences: string[];
  words: number;
  patterns: number;
  stars: number;
};

export function letterFor(unit: PathUnit, next: PathUnit, stars: number): LetterContent {
  const episodes = unit.steps.flatMap((s) => (s.kind === 'reading' ? [s.episode] : []));
  const sentences = [...new Set(episodes.flatMap((e) => e.say))].slice(0, 3);
  return {
    unitTitle: loc(unit.title),
    nextTitle: loc(next.title),
    sentences,
    words: new Set(episodes.flatMap((e) => e.words.map((w) => w.en.toLowerCase()))).size,
    patterns: episodes.length,
    stars,
  };
}

/**
 * Mivo's letter on the line between two units. Waiting for the unit to be finished it is a quiet grey envelope;
 * once ready it wobbles with a gold dot ("Mivo'dan mektup"); once read it stays as a small open envelope to read again.
 */
export function LetterNode({ state, onPress }: { state: 'locked' | 'ready' | 'read'; onPress: () => void }) {
  const wobble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== 'ready') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, { toValue: 1, duration: 140, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(wobble, { toValue: -1, duration: 160, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(wobble, { toValue: 0.6, duration: 140, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: 0, duration: 140, useNativeDriver: true }),
        Animated.delay(1800),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [state, wobble]);
  const ready = state === 'ready';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.node, ready ? styles.nodeReady : state === 'read' ? styles.nodeRead : styles.nodeLocked, pressed && { transform: [{ scale: 0.96 }] }]}
      accessibilityRole="button"
      accessibilityLabel={ready ? t("Mivo'dan mektup") : state === 'read' ? t("Mivo'nun mektubunu tekrar oku") : t("Üniteyi bitirince Mivo'dan bir mektup var!")}
    >
      <Animated.View style={{ transform: [{ rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] }) }] }}>
        <Ionicons name={state === 'read' ? 'mail-open-outline' : 'mail'} size={18} color={ready ? LT.peachInk : state === 'read' ? LT.muted : '#B8B8BE'} />
      </Animated.View>
      {ready ? <Text style={styles.nodeText}>{t("Mivo'dan mektup")}</Text> : null}
      {ready ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

/**
 * The letter itself: the envelope opens (Lottie), then the card underneath fills in: what you can say now (tap to
 * hear), the unit in numbers, and Mivo's note pointing to the next unit.
 */
export function LetterSheet({ content, visible, onClose }: { content: LetterContent | null; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { say } = usePathVoice();
  const [opened, setOpened] = useState(false);
  const reveal = useRef(new Animated.Value(0)).current;
  const lottie = useRef<LottieView>(null);
  useEffect(() => {
    if (!visible) {
      setOpened(false);
      reveal.setValue(0);
      return;
    }
    // The envelope opens and the card rises (its first 110 frames); the rest of the file is not needed.
    const start = setTimeout(() => lottie.current?.play(0, 110), 250);
    const id = setTimeout(() => {
      setOpened(true);
      playSfx('star');
      haptics.success();
      Animated.timing(reveal, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }, 2100);
    return () => {
      clearTimeout(start);
      clearTimeout(id);
    };
  }, [visible, reveal]);
  if (!content) return null;
  const rise = (from: number) => ({
    opacity: reveal,
    transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.shade}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t("Kapat")} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={[styles.envelope, opened && styles.envelopeSmall]}>
              <LottieView ref={lottie} source={lottieAnims.letter} autoPlay={false} loop={false} speed={1.15} style={StyleSheet.absoluteFill} />
            </View>
            <Animated.View style={[styles.head, rise(10)]}>
              <Text style={styles.kicker}>{t("Mivo'dan mektup")}</Text>
              <Text style={styles.title}>{t("{{unit}} tamam!", { unit: content.unitTitle })}</Text>
            </Animated.View>

            {content.sentences.length ? (
              <Animated.View style={[styles.block, rise(16)]}>
                <Text style={styles.blockTitle}>{t("Artık bunları söyleyebilirsin")}</Text>
                {content.sentences.map((line) => (
                  <Pressable key={line} onPress={() => say(line).catch(() => {})} style={({ pressed }) => [styles.line, pressed && { opacity: 0.75 }]} accessibilityRole="button">
                    <Text style={styles.lineText}>{line}</Text>
                    <Ionicons name="volume-medium" size={18} color={LT.peachInk} />
                  </Pressable>
                ))}
              </Animated.View>
            ) : null}

            <Animated.View style={[styles.stats, rise(20)]}>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{content.words}</Text>
                <Text style={styles.statLabel}>{t("kelime")}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{content.patterns}</Text>
                <Text style={styles.statLabel}>{t("kalıp")}</Text>
              </View>
              <View style={[styles.stat, { backgroundColor: LT.goldTint }]}>
                <Text style={[styles.statNum, { color: '#9A6200' }]}>{content.stars}</Text>
                <Text style={[styles.statLabel, { color: '#9A6200' }]}>{t("yıldız")}</Text>
              </View>
            </Animated.View>

            <Animated.View style={[styles.mivo, rise(24)]}>
              <Image source={mivoHomeImages.fab} style={styles.mivoFace} />
              <View style={styles.mivoBubble}>
                <Text style={styles.mivoText}>{t("Harika gidiyorsun! Sırada: {{next}}. Hadi, seni bekliyorum.", { next: content.nextTitle })}</Text>
              </View>
            </Animated.View>
          </ScrollView>
          <Pressable onPress={onClose} style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
            <Text style={styles.ctaText}>{t("Devam et")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  node: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17 },
  nodeLocked: { backgroundColor: '#EEEEF1' },
  nodeRead: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LT.line },
  nodeReady: { backgroundColor: LT.accentTint, borderWidth: 1.5, borderColor: LT.accentLine },
  nodeText: { fontFamily: fonts.headingBold, fontSize: 13, color: LT.peachInk },
  dot: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: LT.gold, borderWidth: 2, borderColor: '#FFFFFF' },

  shade: { flex: 1, backgroundColor: 'rgba(17,17,17,0.4)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 20, gap: 12 },
  body: { alignItems: 'stretch', gap: 16, paddingBottom: 8 },
  envelope: { alignSelf: 'center', width: 200, height: 200, marginBottom: -16 },
  envelopeSmall: { width: 150, height: 150 },
  head: { alignItems: 'center', gap: 4 },
  kicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1, color: LT.peachInk, textTransform: 'uppercase' },
  title: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  block: { gap: 8 },
  blockTitle: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: LT.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: LT.accentTint, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  lineText: { flex: 1, fontFamily: fonts.headingBold, fontSize: 16, color: LT.ink },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: 16, backgroundColor: LT.surfaceAlt },
  statNum: { fontFamily: fonts.headingBold, fontSize: 22, color: LT.ink },
  statLabel: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: LT.muted },
  mivo: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mivoFace: { width: 42, height: 42, borderRadius: 21, backgroundColor: LT.accentTint },
  mivoBubble: { flex: 1, backgroundColor: LT.surfaceAlt, borderRadius: 16, borderTopLeftRadius: 6, paddingVertical: 10, paddingHorizontal: 12 },
  mivoText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: LT.ink },
  cta: { height: 54, borderRadius: 27, backgroundColor: LT.ink, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
});
