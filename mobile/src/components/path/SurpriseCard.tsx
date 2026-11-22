import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Surprise } from '../../data/surprises';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { haptics } from '../../lib/haptics';
import { usePathVoice } from '../../lib/pathVoice';
import { playSfx } from '../../lib/sfx';
import { fonts } from '../../theme/tokens';

const INK = '#111111';
const GOLD = '#F5A300';

/**
 * Mivo's surprise at a lesson end: a wrapped gift that wobbles until the learner taps it, then opens on something real
 * (an everyday phrase to keep, a small fact about English in Britain, or a "say it today" line from the episode).
 */
export function SurpriseCard({ surprise }: { surprise: Surprise }) {
  const [open, setOpen] = useState(false);
  const wobble = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const { say } = usePathVoice();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (open) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: -1, duration: 140, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: 0.6, duration: 120, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.delay(1600),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [open, wobble]);

  const reveal = () => {
    haptics.success();
    playSfx('unlock');
    setOpen(true);
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
    setTimeout(() => say(surprise.en), 450);
  };

  const keep = async () => {
    if (surprise.kind !== 'phrase' || saved === 'saving' || saved === 'saved') return;
    setSaved('saving');
    try {
      await api.post('/vocab-cards', { term: surprise.en, translation: surprise.meaning, example_sentence: surprise.example, source_label: t("Mivo'nun sürprizi") });
      queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      haptics.light();
      setSaved('saved');
    } catch {
      setSaved('error');
    }
  };

  if (!open) {
    return (
      <Pressable onPress={reveal} style={({ pressed }) => [styles.closed, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button" accessibilityLabel={t("Mivo'nun sürprizini aç")}>
        <Animated.View style={[styles.gift, { transform: [{ rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] }) }] }]}>
          <Ionicons name="gift" size={30} color="#FFFFFF" />
        </Animated.View>
        <View style={{ flex: 1 }}>
          <Text style={styles.closedTitle}>{t("Mivo sana bir sürpriz bıraktı")}</Text>
          <Text style={styles.closedSub}>{t("Açmak için dokun")}</Text>
        </View>
        <Ionicons name="sparkles" size={18} color={GOLD} />
      </Pressable>
    );
  }

  const kicker =
    surprise.kind === 'phrase' ? t("Gerçek hayattan bir kalıp") : surprise.kind === 'note' ? t("İngiltere'den bir bilgi") : t("Bugünün görevi: bunu birine söyle");
  return (
    <Animated.View style={[styles.open, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
      <View style={styles.openHead}>
        <View style={styles.giftSmall}>
          <Ionicons name="gift" size={14} color="#FFFFFF" />
        </View>
        <Text style={styles.kicker}>{kicker}</Text>
      </View>
      <Pressable onPress={() => say(surprise.en)} style={styles.lineRow} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
        <Text style={styles.line}>{surprise.en}</Text>
        <View style={styles.listen}>
          <Ionicons name="volume-medium" size={16} color={INK} />
        </View>
      </Pressable>
      {surprise.kind === 'phrase' ? (
        <>
          <Text style={styles.meaning}>{surprise.meaning}</Text>
          <Text style={styles.example}>{surprise.example}</Text>
          <Pressable onPress={keep} disabled={saved === 'saving' || saved === 'saved'} style={({ pressed }) => [styles.keep, saved === 'saved' && styles.keepDone, pressed && { opacity: 0.85 }]} accessibilityRole="button">
            <Ionicons name={saved === 'saved' ? 'checkmark' : 'add'} size={16} color={saved === 'saved' ? '#16A34A' : INK} />
            <Text style={[styles.keepText, saved === 'saved' && { color: '#16A34A' }]}>
              {saved === 'saved' ? t("Kelime bankana eklendi") : saved === 'error' ? t("Eklenemedi, tekrar dene") : t("Kelime bankama ekle")}
            </Text>
          </Pressable>
        </>
      ) : surprise.kind === 'note' ? (
        <Text style={styles.meaning}>{surprise.text}</Text>
      ) : surprise.meaning ? (
        <Text style={styles.meaning}>{surprise.meaning}</Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  closed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    backgroundColor: '#FFF8E6',
    borderWidth: 1.5,
    borderColor: '#F7DC9A',
    borderStyle: 'dashed',
  },
  gift: { width: 52, height: 52, borderRadius: 16, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  closedTitle: { fontFamily: fonts.headingBold, fontSize: 15, color: INK },
  closedSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#9A6200', marginTop: 2 },
  open: {
    padding: 16,
    gap: 8,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F7DC9A',
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  openHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  giftSmall: { width: 24, height: 24, borderRadius: 8, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  kicker: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 11.5, letterSpacing: 0.8, color: '#9A6200', textTransform: 'uppercase' },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 26, color: INK },
  listen: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F5F5F7', alignItems: 'center', justifyContent: 'center' },
  meaning: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: '#4A4A4F' },
  example: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#8A8A90', fontStyle: 'italic' },
  keep: { alignSelf: 'flex-start', marginTop: 4, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: '#F5F5F7', flexDirection: 'row', alignItems: 'center', gap: 6 },
  keepDone: { backgroundColor: '#EAF9F0' },
  keepText: { fontFamily: fonts.headingBold, fontSize: 13, color: INK },
});
