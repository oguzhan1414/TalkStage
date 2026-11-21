import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { t } from '../../i18n';
import { subscribeMivo } from '../../lib/mivoBus';
import { fonts } from '../../theme/tokens';
import { LT } from './lessonTheme';

/**
 * Small reward effects drawn over the lesson screen:
 * - RewardLayer: a "+1" with sparkles that flies up on every right answer.
 * - ComboToast: a pill that drops in from the top at 3, 5, 8, ... right answers in a row.
 */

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

const styles = StyleSheet.create({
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
    shadowColor: LT.ink,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  plusText: { fontFamily: fonts.headingSemiBold, fontSize: 18, color: '#B45309' },
  combo: { position: 'absolute', top: 58, alignSelf: 'center', zIndex: 15 },
  comboFill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  comboText: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: '#FFFFFF' },
});
