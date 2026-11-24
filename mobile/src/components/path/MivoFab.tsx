import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { mivoHomeImages } from '../../assets/images';
import { t } from '../../i18n';
import { haptics } from '../../lib/haptics';
import { localDay } from '../../widget/widgetData';
import { fonts } from '../../theme/tokens';

const SIZE = 66;
const TEASER_KEY = 'spekvia.mivoFab.teaser';

/**
 * Mivo in Today's bottom right corner: the way to talk with him. Once a day a small bubble peeks out ("Psst… shall
 * we talk about 'New faces'?") for a few seconds; a tap opens a little menu: talk about the last episode, or a free
 * chat. When the one free chat is used, the menu offers Pro instead.
 */
export function MivoFab({
  bottom,
  episodeTitle,
  locked,
  still,
  onEpisode,
  onFree,
  onPro,
  menuSignal = 0,
}: {
  bottom: number;
  /** Bumped from outside (the unit card's Mivo button) to open the menu. */
  menuSignal?: number;
  episodeTitle: string | null;
  locked: boolean;
  still: boolean;
  onEpisode: () => void;
  onFree: () => void;
  onPro: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  useEffect(() => {
    if (menuSignal > 0) setOpen(true);
  }, [menuSignal]);
  const bob = useRef(new Animated.Value(0)).current;
  const peek = useRef(new Animated.Value(0)).current;

  // A gentle breathing hop, so he reads as alive.
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [still, bob]);

  // The teaser: once a day, a moment after Today opens, for about five seconds.
  useEffect(() => {
    if (!episodeTitle || locked) return;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    void AsyncStorage.getItem(TEASER_KEY).then((day) => {
      if (!alive || day === localDay()) return;
      void AsyncStorage.setItem(TEASER_KEY, localDay());
      timers.push(
        setTimeout(() => {
          setTeaser(true);
          Animated.spring(peek, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
        }, 1600)
      );
      timers.push(
        setTimeout(() => {
          Animated.timing(peek, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setTeaser(false));
        }, 7200)
      );
    });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [episodeTitle, locked, peek]);

  const choose = (fn: () => void) => {
    setOpen(false);
    haptics.success();
    fn();
  };

  return (
    <>
      <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
        {teaser && episodeTitle ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.teaser, { opacity: peek, transform: [{ scale: peek.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }, { translateX: peek.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}
          >
            <Text style={styles.teaserText} numberOfLines={2}>
              {t("Psst… “{{title}}” bölümünü konuşalım mı?", { title: episodeTitle })}
            </Text>
            <View style={styles.teaserTail} />
          </Animated.View>
        ) : null}
        <Pressable
          onPress={() => {
            haptics.light();
            setOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={t("Mivo ile konuş")}
          style={({ pressed }) => [pressed && { transform: [{ scale: 0.94 }] }]}
        >
          <Animated.View style={[styles.fab, { transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }]}>
            <Image source={mivoHomeImages.fab} style={styles.face} resizeMode="cover" />
            <View style={[styles.badge, locked && { backgroundColor: '#F5A300' }]}>
              <Ionicons name={locked ? 'star' : 'mic'} size={12} color="#FFFFFF" />
            </View>
          </Animated.View>
        </Pressable>
      </View>

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.shade} onPress={() => setOpen(false)} accessibilityLabel={t("Kapat")}>
          <View style={[styles.menu, { bottom: bottom + SIZE + 12 }]}>
            <View style={styles.menuHead}>
              <Image source={mivoHomeImages.fab} style={styles.menuFace} resizeMode="cover" />
              <Text style={styles.menuTitle}>{t("Ne konuşalım?")}</Text>
            </View>
            {locked ? (
              <>
                <Text style={styles.menuNote}>{t("Ücretsiz sohbet hakkını kullandın. Pro ile benimle istediğin kadar konuşabilirsin.")}</Text>
                <Pressable onPress={() => choose(onPro)} accessibilityRole="button" style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
                  <LinearGradient colors={['#FFD15C', '#F5A300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.menuGold}>
                    <Text style={[styles.menuRowTitle, { color: '#5A3A00' }]}>👑 {t("Pro ile konuş")}</Text>
                  </LinearGradient>
                </Pressable>
              </>
            ) : (
              <>
                {episodeTitle ? (
                  <Pressable onPress={() => choose(onEpisode)} style={({ pressed }) => [styles.menuRow, styles.menuRowMain, pressed && { opacity: 0.9 }]} accessibilityRole="button">
                    <View style={styles.menuIconInk}>
                      <Ionicons name="book" size={17} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.menuRowTitle, { color: '#FFFFFF' }]}>{t("Bu bölümü konuş")}</Text>
                      <Text style={[styles.menuRowSub, { color: 'rgba(255,255,255,0.7)' }]} numberOfLines={1}>
                        “{episodeTitle}”
                      </Text>
                    </View>
                    <Ionicons name="mic" size={18} color="#FFFFFF" />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => choose(onFree)} style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.85 }]} accessibilityRole="button">
                  <View style={styles.menuIcon}>
                    <Ionicons name="chatbubbles" size={17} color="#5B3FD0" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuRowTitle}>{t("Serbest sohbet")}</Text>
                    <Text style={styles.menuRowSub}>{t("İstediğin konuda konuş")}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#9A9AA0" />
                </Pressable>
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fab: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#5B3FD0',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  face: { width: SIZE - 6, height: SIZE - 6, borderRadius: (SIZE - 6) / 2, backgroundColor: '#ECE7FF' },
  badge: { position: 'absolute', right: -4, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: '#8B6CF0', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  teaser: {
    maxWidth: 220,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: '#111111',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  teaserText: { fontFamily: fonts.headingSemiBold, fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  teaserTail: { position: 'absolute', right: -5, top: '50%', marginTop: -6, width: 12, height: 12, backgroundColor: '#111111', transform: [{ rotate: '45deg' }] },
  shade: { flex: 1, backgroundColor: 'rgba(17,17,17,0.25)' },
  menu: {
    position: 'absolute',
    right: 16,
    width: 290,
    padding: 14,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    gap: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  menuHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  menuFace: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#ECE7FF' },
  menuTitle: { fontFamily: fonts.headingBold, fontSize: 17, color: '#111111' },
  menuNote: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: '#4A4A4F' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: '#F5F5F7' },
  menuRowMain: { backgroundColor: '#111111' },
  menuIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#ECE7FF', alignItems: 'center', justifyContent: 'center' },
  menuIconInk: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  menuRowTitle: { fontFamily: fonts.headingBold, fontSize: 15, color: '#111111' },
  menuRowSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#6B6B6B' },
  menuGold: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
