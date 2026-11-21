import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';

import { haptics } from '../../lib/haptics';
import { playSfx, preloadSfx } from '../../lib/sfx';

/**
 * Mivo's hello on the welcome screen: six drawn frames (assets/images/companion/mivo/welcome) played as poses on a
 * portrait card. Each pose change is hidden in a small hop or squash, so it reads as one lively move:
 * smile → wave → "Hey!" → wink and point → arms open with "Get Started!" → a happy fist pump, then he keeps
 * waving now and then. `celebrate` (a new key) plays the fist pump again with a big hop (the start button).
 */
const FRAMES = [
  require('../../../assets/images/companion/mivo/welcome/kare_1.webp'),
  require('../../../assets/images/companion/mivo/welcome/kare_2.webp'),
  require('../../../assets/images/companion/mivo/welcome/kare_3.webp'),
  require('../../../assets/images/companion/mivo/welcome/kare_4.webp'),
  require('../../../assets/images/companion/mivo/welcome/kare_5.webp'),
  require('../../../assets/images/companion/mivo/welcome/kare_6.webp'),
];

type Move = 'hop' | 'squash' | 'wiggle' | 'bigHop';
/** The opening: when (ms) each pose comes and how the change is hidden. */
const INTRO: { frame: number; at: number; move: Move }[] = [
  { frame: 1, at: 750, move: 'squash' },
  { frame: 2, at: 1450, move: 'wiggle' },
  { frame: 3, at: 2200, move: 'hop' },
  { frame: 4, at: 2950, move: 'squash' },
  { frame: 5, at: 3700, move: 'bigHop' },
  { frame: 0, at: 4700, move: 'squash' },
];

export function WelcomeMivo({
  size,
  celebrate,
  onReady,
  pace = 1,
}: {
  size: number;
  /** Speeds the opening up (0.4 = 2.5× faster), for places seen every day such as a lesson cover. */
  pace?: number;
  /** Change it to play the fist pump again (the start button was pressed). */
  celebrate: number;
  /** The "Get Started!" pose has come: the real start button can appear. */
  onReady: () => void;
}) {
  const [frame, setFrame] = useState(0);
  const enter = useRef(new Animated.Value(0)).current;
  const hopY = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(1)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const readySent = useRef(false);

  const move = (m: Move) => {
    if (m === 'hop' || m === 'bigHop') {
      const h = m === 'bigHop' ? -26 : -14;
      Animated.sequence([
        Animated.timing(squash, { toValue: 0.94, duration: 70, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(hopY, { toValue: h, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(squash, { toValue: 1.04, friction: 5, tension: 200, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(hopY, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.spring(squash, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
        ]),
      ]).start();
    } else if (m === 'squash') {
      squash.setValue(0.95);
      Animated.spring(squash, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
    } else {
      Animated.sequence(
        [3, -3, 2, -1, 0].map((toValue) => Animated.timing(tilt, { toValue, duration: 70, useNativeDriver: true }))
      ).start();
    }
  };

  const show = (f: number, m: Move) => {
    setFrame(f);
    move(m);
    playSfx(f === 5 ? 'complete' : f === 2 || f === 4 ? 'star' : 'tap');
    if (f === 2 || f === 5) haptics.light();
    if (f === 4) {
      Animated.timing(glow, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      if (!readySent.current) {
        readySent.current = true;
        onReady();
      }
    }
  };

  useEffect(() => {
    preloadSfx();
    Animated.spring(enter, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }).start();
    Animated.loop(Animated.timing(twinkle, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })).start();
    INTRO.forEach((b) => timers.current.push(setTimeout(() => show(b.frame, b.move), b.at * pace)));
    // After the opening he keeps waving every few seconds.
    const wave = setInterval(() => {
      show(1, 'squash');
      timers.current.push(setTimeout(() => show(0, 'squash'), 1100));
    }, 5200);
    return () => {
      timers.current.forEach(clearTimeout);
      clearInterval(wave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!celebrate) return;
    show(5, 'bigHop');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate]);

  /** A tap on the card jumps to the "Get Started!" pose at once. */
  const skip = () => {
    if (readySent.current) {
      show(2, 'wiggle');
      return;
    }
    timers.current.forEach(clearTimeout);
    timers.current = [];
    show(4, 'hop');
  };

  const sparkle = (x: number, y: number, s: number, phase: number) => (
    <Animated.View
      style={[
        styles.sparkle,
        {
          left: x,
          top: y,
          opacity: twinkle.interpolate({ inputRange: [0, 0.5, 1], outputRange: phase ? [1, 0.3, 1] : [0.3, 1, 0.3] }),
          transform: [{ scale: twinkle.interpolate({ inputRange: [0, 0.5, 1], outputRange: phase ? [1, 0.7, 1] : [0.7, 1.1, 0.7] }) }],
        },
      ]}
    >
      <Ionicons name="sparkles" size={s} color={phase ? '#FFC531' : '#8B5CF6'} />
    </Animated.View>
  );

  const box = size + 64;
  const inner = size - 8; // inside the card's 4 px white border
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {/* a soft glow that blooms behind the card when he says "Get Started!" */}
      <Animated.View
        style={[
          styles.glow,
          { width: size * 1.18, height: size * 1.18, borderRadius: size * 0.59, opacity: glow, transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] },
        ]}
      />
      {sparkle(4, box * 0.18, 26, 0)}
      {sparkle(box - 34, box * 0.08, 20, 1)}
      {sparkle(box - 30, box * 0.72, 24, 0)}
      {sparkle(10, box * 0.78, 18, 1)}
      <Animated.View
        style={{
          opacity: enter,
          transform: [
            { translateY: Animated.add(hopY, enter.interpolate({ inputRange: [0, 1], outputRange: [60, 0] })) },
            { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            { rotate: Animated.add(tilt, enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] })).interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) },
            { scaleY: squash },
            { scaleX: squash.interpolate({ inputRange: [0.9, 1, 1.1], outputRange: [1.06, 1, 0.96] }) },
          ],
        }}
      >
        <Pressable onPress={skip} style={[styles.card, { width: size, height: size, borderRadius: size * 0.14 }]} accessibilityRole="image" accessibilityLabel="Mivo">
          {FRAMES.map((src, i) => (
            // Exact pixel size: on Android an absolute-fill image keeps its own size and shows only a corner.
            <Image key={i} source={src} style={{ position: 'absolute', left: 0, top: 0, width: inner, height: inner, opacity: i === frame ? 1 : 0 }} resizeMode="cover" fadeDuration={0} />
          ))}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    backgroundColor: '#F7F5FD',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#3B2F8F',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  glow: { position: 'absolute', backgroundColor: 'rgba(167,139,250,0.35)' },
  sparkle: { position: 'absolute' },
});
