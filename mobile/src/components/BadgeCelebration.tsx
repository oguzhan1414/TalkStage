import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { BADGE_BY_ID } from '../constants/badges';
import { haptics } from '../lib/haptics';
import { markBadgesSeen, onBadgeStates, requestBadgeSync } from '../lib/badges';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, profileLook as L } from '../theme/tokens';
import type { BadgeState } from '../types/api';
import { t } from '../i18n';
import { useAuth } from '../context/AuthContext';

/**
 * Mounted once under the providers. Keeps the ['badges'] query fresh from every sync, re-checks badges when
 * the app comes back to the foreground, and celebrates newly earned badges (one card at a time).
 */
export function BadgeCelebration() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const [queue, setQueue] = useState<string[]>([]);
  const shownRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return onBadgeStates((states: BadgeState[]) => {
      queryClient.setQueryData(['badges'], states);
      const fresh = states.filter((s) => s.earned && s.unseen && !shownRef.current.has(s.id)).map((s) => s.id);
      if (fresh.length === 0) return;
      fresh.forEach((id) => shownRef.current.add(id));
      setQueue((prev) => [...prev, ...fresh]);
    });
  }, [queryClient]);

  useEffect(() => {
    if (!session) return;
    requestBadgeSync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') requestBadgeSync();
    });
    return () => sub.remove();
  }, [session]);

  const current = queue[0] ? BADGE_BY_ID[queue[0]] : null;

  useEffect(() => {
    if (current) haptics.success();
  }, [current]);

  const dismiss = useCallback(() => {
    setQueue((prev) => {
      const [first, ...rest] = prev;
      if (first) markBadgesSeen([first]);
      return rest;
    });
  }, []);

  if (!current) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <LinearGradient colors={['#FFF8E6', '#FFE7A8']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={styles.card}>
          <Text style={styles.eyebrow}>{t("YENİ ROZET")} ✨</Text>
          <View style={styles.glow}>
            <Image source={current.image} style={styles.image} resizeMode="contain" />
          </View>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.criteria}>{current.criteriaText}</Text>
          {queue.length > 1 ? <Text style={styles.more}>{t("+{{count}} rozet daha", { count: queue.length - 1 })}</Text> : null}
          <Pressable onPress={dismiss} style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
            <Text style={styles.buttonText}>{t("Harika!")}</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17, 17, 17, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, borderRadius: 32, padding: 24, paddingTop: 22, alignItems: 'center', gap: 6, overflow: 'hidden' },
  eyebrow: { fontFamily: fonts.headingBold, fontSize: 11.5, letterSpacing: 1.6, color: '#8A5A00' },
  glow: { width: 220, height: 220, borderRadius: 110, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.6)', marginVertical: 6 },
  image: { width: 180, height: 180 },
  title: { fontFamily: fonts.headingBold, fontSize: 23, letterSpacing: -0.4, color: L.ink, textAlign: 'center' },
  criteria: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#6B5A3A', textAlign: 'center', lineHeight: 20 },
  more: { fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: '#8A5A00', marginTop: 4 },
  button: { alignSelf: 'stretch', marginTop: 16, backgroundColor: L.ink, borderRadius: 28, height: 54, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
});
