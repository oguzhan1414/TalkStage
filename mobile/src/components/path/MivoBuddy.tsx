import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { mivoImages, mivoWaveImage } from '../../assets/images';
import { t } from '../../i18n';
import { fonts } from '../../theme/tokens';
import { LT } from './lessonTheme';

export type BuddyMood = 'idle' | 'wave' | 'cheer';

export const BUDDY_W = 84;
export const BUDDY_H = 112;
const BUBBLE_W = 210;

const POSES: Record<BuddyMood, number> = {
  idle: mivoImages.idle,
  wave: mivoWaveImage,
  cheer: mivoImages.success,
};

/**
 * Mivo standing beside the next step on Today's road. He breathes gently, hops when tapped (with a short line in a
 * bubble above him), jumps for joy when new stars arrive, and walks along to the new step when the road moves on.
 * `x` and `y` are his top-left corner in the road's scroll content; a change of place is walked, not jumped.
 */
export function MivoBuddy({
  x,
  y,
  mood,
  line,
  still,
  screenW,
  onPress,
}: {
  x: number;
  y: number;
  mood: BuddyMood;
  /** A short line in a bubble above him, or nothing. */
  line: string | null;
  /** Reduced motion: no breathing, no walking. */
  still: boolean;
  /** Screen width, so his bubble never runs off the edge. */
  screenW: number;
  onPress: () => void;
}) {
  const pos = useRef(new Animated.ValueXY({ x, y })).current;
  const placed = useRef(false);
  const lastX = useRef(x);
  const step = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const bubble = useRef(new Animated.Value(0)).current;
  const facing = useRef(new Animated.Value(1)).current;

  // Walk to a new place: a few small steps while sliding there, facing the way he goes.
  useEffect(() => {
    const fromX = lastX.current;
    lastX.current = x;
    if (!placed.current || still) {
      placed.current = true;
      pos.setValue({ x, y });
      return;
    }
    facing.setValue(x < fromX ? -1 : 1);
    step.setValue(0);
    const walk = Animated.parallel([
      Animated.timing(pos, { toValue: { x, y }, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(step, { toValue: 5, duration: 1100, easing: Easing.linear, useNativeDriver: true }),
    ]);
    walk.start(() => facing.setValue(1));
    return () => walk.stop();
  }, [x, y, still, pos, step, facing]);

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [breathe, still]);

  // A jump for joy, and a small hop for a tap.
  useEffect(() => {
    if (mood !== 'cheer' || still) return;
    hop.setValue(0);
    const jump = Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 260, easing: Easing.bounce, useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0.7, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 240, easing: Easing.bounce, useNativeDriver: true }),
    ]);
    jump.start();
    return () => jump.stop();
  }, [mood, hop, still]);

  useEffect(() => {
    Animated.spring(bubble, { toValue: line ? 1 : 0, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [line, bubble]);

  const tap = () => {
    if (!still) {
      hop.setValue(0);
      Animated.sequence([
        Animated.timing(hop, { toValue: 0.45, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(hop, { toValue: 0, friction: 4, tension: 180, useNativeDriver: true }),
      ]).start();
    }
    onPress();
  };

  // Steps while walking: a little bob for each of the five steps.
  const stepBob = step.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], outputRange: [0, -6, 0, -6, 0, -6, 0, -6, 0, -6, 0] });
  const stepTilt = step.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], outputRange: ['0deg', '-4deg', '0deg', '4deg', '0deg', '-4deg', '0deg', '4deg', '0deg', '-4deg', '0deg'] });

  // The bubble is centred on him, pushed back inside the screen near the edges.
  const bubbleLeft = (BUDDY_W - BUBBLE_W) / 2;
  const shift = Math.max(0, 8 - (x + bubbleLeft)) + Math.min(0, screenW - 8 - (x + bubbleLeft + BUBBLE_W));

  return (
    <Animated.View pointerEvents="box-none" style={[styles.wrap, { transform: [{ translateX: pos.x }, { translateY: pos.y }] }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubble,
          {
            left: bubbleLeft + shift,
            opacity: bubble,
            transform: [{ translateY: bubble.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }, { scale: bubble.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
          },
        ]}
      >
        <Text style={styles.bubbleText} numberOfLines={4}>
          {line ?? ''}
        </Text>
        <View style={[styles.bubbleTail, { left: BUBBLE_W / 2 - 6 - shift }]} />
      </Animated.View>
      <Pressable onPress={tap} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Mivo")}>
        <View style={styles.shadow} />
        <Animated.View
          style={{
            transform: [
              { translateY: Animated.add(stepBob, hop.interpolate({ inputRange: [0, 1], outputRange: [0, -34] })) },
              { rotate: stepTilt },
              { scaleX: facing },
              { scaleY: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) },
            ],
          }}
        >
          <Animated.Image source={POSES[mood]} style={styles.img} resizeMode="contain" />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, top: 0, width: BUDDY_W, alignItems: 'center', zIndex: 5 },
  img: { width: BUDDY_W, height: BUDDY_H },
  shadow: { position: 'absolute', bottom: 2, alignSelf: 'center', width: 46, height: 10, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.08)' },
  bubble: {
    position: 'absolute',
    bottom: BUDDY_H + 6,
    width: BUBBLE_W,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  bubbleText: { fontFamily: fonts.headingSemiBold, fontSize: 13, lineHeight: 18, color: LT.ink, textAlign: 'center' },
  bubbleTail: { position: 'absolute', bottom: -6, width: 12, height: 12, borderRadius: 2, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] },
});
