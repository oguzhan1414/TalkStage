import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';

import { t } from '../../i18n';
import { playSfx } from '../../lib/sfx';
import {
  BUDDY_FOREGROUNDS,
  BuddyBody,
  BuddyBubble,
  BuddyCrown,
  BuddyRays,
  STAR_SLOTS,
  StarBar,
  StarSlot,
  bubbleOrigin,
  type BuddyStage,
  type StickerPass,
} from './starBuddyArt';

export type { BuddyStage } from './starBuddyArt';

const WIDTH = 480;
const HEIGHT = 600;
const SCENE_Y = 70;
const PASSES: StickerPass[] = ['shadow', 'edge', 'color'];
const IDLE_STEPS = Array.from({ length: 17 }, (_, i) => i / 16);
const IDLE_OFFSETS = IDLE_STEPS.map((phase) => -3 * Math.sin(phase * 2 * Math.PI));
const MAX_EXTRAS = BUDDY_FOREGROUNDS[3].length + 2;

function timing(value: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.quad)) {
  return Animated.timing(value, { toValue, duration, easing, useNativeDriver: true, isInteraction: false });
}

function spring(value: Animated.Value, toValue: number, friction: number, delay = 0) {
  return Animated.spring(value, { toValue, friction, tension: 140, delay, useNativeDriver: true, isInteraction: false });
}

function Artwork({ children, scene = false, shadow = false }: { children: ReactNode; scene?: boolean; shadow?: boolean }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      {scene ? <G transform={`translate(${shadow ? 10 : 0} ${SCENE_Y + (shadow ? 12 : 0)})`}>{children}</G> : children}
    </Svg>
  );
}

export function StarBuddy({
  stars, size = 200, animateFrom, rewardDelay = 160, transparent = false,
}: {
  stars: BuddyStage;
  size?: number;
  animateFrom?: number;
  rewardDelay?: number;
  transparent?: boolean;
}) {
  const from = ([0, 1, 2, 3] as const).find((stage) => stage === animateFrom && stage < stars) ?? stars;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("{{n}} / 3 yıldız", { n: stars })}
      style={{ width: size, height: size * HEIGHT / WIDTH, alignSelf: 'center' }}
    >
      <BuddyScene key={`${from}:${stars}`} from={from} stars={stars} unit={size / WIDTH} rewardDelay={rewardDelay} transparent={transparent} />
    </View>
  );
}

function BuddyScene({ from, stars, unit, rewardDelay, transparent }: {
  from: BuddyStage;
  stars: BuddyStage;
  unit: number;
  rewardDelay: number;
  transparent: boolean;
}) {
  const advancing = from < stars;
  const [stage, setStage] = useState(from);
  const [motion] = useState(() => {
    const idle = new Animated.Value(0);
    const jump = new Animated.Value(0);
    return {
      star: new Animated.Value(0),
      squash: new Animated.Value(0),
      jump,
      bubble: new Animated.Value(1),
      idle,
      travel: Animated.add(jump, idle.interpolate({ inputRange: IDLE_STEPS, outputRange: IDLE_OFFSETS })),
      spin: new Animated.Value(0),
      extras: Array.from({ length: MAX_EXTRAS }, () => new Animated.Value(0)),
    };
  });

  useEffect(() => {
    const idle = Animated.loop(timing(motion.idle, 1, 2400, Easing.linear));
    if (!advancing) {
      idle.start();
      return () => idle.stop();
    }

    const star = Animated.sequence([timing(motion.star, 1.25, 180), spring(motion.star, 1, 5)]);
    const prepare = Animated.parallel([timing(motion.squash, 1, 120), timing(motion.bubble, 0, 100)]);
    const bounce = Animated.parallel([
      spring(motion.squash, 0, 7),
      Animated.sequence([timing(motion.jump, -18, 85), spring(motion.jump, 0, 6)]),
      Animated.sequence([timing(motion.bubble, 1.1, 155), spring(motion.bubble, 1, 6)]),
    ]);

    const enter = setTimeout(() => {
      playSfx('star');
      star.start(({ finished }) => {
        if (finished && stars === 3) playSfx('complete');
      });
      prepare.start(({ finished }) => {
        if (!finished) return;
        setStage(stars);
        bounce.start(({ finished: settled }) => {
          if (settled) idle.start();
        });
      });
    }, rewardDelay);

    return () => {
      clearTimeout(enter);
      prepare.stop();
      bounce.stop();
      star.stop();
      idle.stop();
    };
  }, [advancing, motion, rewardDelay, stars]);

  useEffect(() => {
    if (!advancing || stage !== stars) return;
    const count = BUDDY_FOREGROUNDS[stage].length + (stage === 3 ? 2 : 0);
    const entrance = Animated.parallel(motion.extras.slice(0, count).map((value, i) => spring(value, 1, 6, i * 80)));
    entrance.start();
    return () => entrance.stop();
  }, [advancing, motion, stage, stars]);

  useEffect(() => {
    if (stage !== 3) return;
    const spin = Animated.loop(timing(motion.spin, 1, 20000, Easing.linear));
    spin.start();
    return () => spin.stop();
  }, [motion, stage]);

  const origin = (x: number, y: number) => [x * unit, y * unit, 0];
  const [bubbleX, bubbleY] = bubbleOrigin(stage);
  const squashStyle = {
    transformOrigin: origin(246, 500),
    transform: [
      { scaleX: motion.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
      { scaleY: motion.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
    ],
  };
  const extrasEntering = advancing && stage === stars;
  const extraScale = (index: number) => extrasEntering ? motion.extras[index] : 1;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Artwork>
        {transparent ? null : <Rect width={WIDTH} height={HEIGHT} rx={32} fill="#FFF3EC" />}
        <StarBar />
        {STAR_SLOTS.map((x, i) => <StarSlot key={x} x={x} filled={i < from} />)}
      </Artwork>
      {STAR_SLOTS.slice(from, stars).map((x) => (
        <Animated.View
          key={x}
          style={[
            StyleSheet.absoluteFill,
            {
              transformOrigin: origin(x, 70),
              transform: [
                { scale: motion.star },
                { rotate: motion.star.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'], extrapolate: 'clamp' }) },
              ],
            },
          ]}
        >
          <Artwork><StarSlot x={x} filled /></Artwork>
        </Animated.View>
      ))}
      {stage === 3 ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transformOrigin: origin(246, 300 + SCENE_Y),
              transform: [
                { scale: extraScale(0) },
                { rotate: motion.spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
              ],
            },
          ]}
        >
          <Artwork scene><BuddyRays /></Artwork>
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: motion.travel }] }]}>
        {/* All parts cast their shadow first, then the white sticker edge, then the original ink and colors. */}
        {PASSES.map((pass) => (
          <View
            key={pass}
            style={[StyleSheet.absoluteFill, pass === 'shadow' && styles.shadow]}
            needsOffscreenAlphaCompositing={pass === 'shadow'}
          >
            <Animated.View style={[StyleSheet.absoluteFill, squashStyle]}>
              <Artwork scene shadow={pass === 'shadow'}><BuddyBody stage={stage} pass={pass} /></Artwork>
              {stage === 3 ? (
                <Animated.View
                  style={[StyleSheet.absoluteFill, { transformOrigin: origin(246, 176), transform: [{ scale: extraScale(1) }] }]}
                >
                  <Artwork scene shadow={pass === 'shadow'}><BuddyCrown pass={pass} /></Artwork>
                </Animated.View>
              ) : null}
            </Animated.View>
            <Animated.View
              style={[StyleSheet.absoluteFill, { transformOrigin: origin(bubbleX, bubbleY + SCENE_Y), transform: [{ scale: motion.bubble }] }]}
            >
              <Artwork scene shadow={pass === 'shadow'}><BuddyBubble stage={stage} pass={pass} /></Artwork>
            </Animated.View>
          </View>
        ))}
      </Animated.View>
      {BUDDY_FOREGROUNDS[stage].map(({ x, y, art }, i) => (
        <Animated.View
          key={x}
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: origin(x, y + SCENE_Y), transform: [{ scale: extraScale(i + (stage === 3 ? 2 : 0)) }] },
          ]}
        >
          <Artwork scene>{art}</Artwork>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { opacity: 0.16 },
});
