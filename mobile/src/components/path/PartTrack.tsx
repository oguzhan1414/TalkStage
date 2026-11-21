import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { fonts } from '../../theme/tokens';
import { LT } from './lessonTheme';

/**
 * The lesson's one progress strip: three thin segments (words, grammar, practice). A finished part is gold, the part
 * being played fills in ink, the rest wait in light grey. A small flame counter appears once the learner has 3 right
 * answers in a row; at a milestone (5, 8, every 5) the strip shines once.
 */
export function PartTrack({ part, value, partsDone, run, shineKey }: { part: number; value: number; partsDone: number; run: number; shineKey: number }) {
  const shine = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!shineKey) return;
    shine.setValue(0);
    Animated.sequence([
      Animated.timing(shine, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(shine, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [shineKey, shine]);
  useEffect(() => {
    if (run < 3) return;
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [run, pop]);

  return (
    <View style={styles.row}>
      <View style={styles.track}>
        {[0, 1, 2].map((i) => {
          const done = i < part || (i > part && i < partsDone);
          return <Segment key={i} fill={done ? 1 : i === part ? value : 0} gold={done} />;
        })}
        <Animated.View pointerEvents="none" style={[styles.shine, { opacity: shine }]} />
      </View>
      {run >= 3 ? (
        <Animated.View style={[styles.flame, { transform: [{ scale: pop }] }]}>
          <Ionicons name="flame" size={14} color="#FF385C" />
          <Text style={styles.flameText}>{run}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

export function Segment({ fill, gold = false }: { fill: number; gold?: boolean }) {
  const v = useRef(new Animated.Value(fill)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0, Math.min(1, fill)), duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [fill, v]);
  return (
    <View style={styles.segment}>
      <Animated.View
        style={[styles.segmentFill, { backgroundColor: gold ? LT.gold : LT.ink, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: LT.lineSoft, overflow: 'hidden' },
  segmentFill: { height: '100%', borderRadius: 3 },
  shine: { position: 'absolute', left: -4, right: -4, top: -6, bottom: -6, borderRadius: 8, backgroundColor: 'rgba(245,163,0,0.25)' },
  flame: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: LT.surfaceAlt },
  flameText: { fontFamily: fonts.headingBold, fontSize: 13, color: LT.ink },
});
