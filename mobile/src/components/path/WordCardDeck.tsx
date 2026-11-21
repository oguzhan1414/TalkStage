import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { LT } from './lessonTheme';

/**
 * A deck of word cards for the lesson's word steps ("Yeni kelime", "Bu ne?").
 *
 * Up to two cards wait tilted behind the current one (warm cream and soft indigo). When `cardKey` changes the
 * current card is thrown off to the left and the card behind rises into its place, so going to the next word feels
 * like dealing from a deck. `flipped` turns the card over in 3D to show `back` (the word after an answer).
 *
 * Plain React Native Animated with the native driver, like the other lesson animations (components/path/anim.tsx).
 */

type Tone = 'ok' | 'bad' | 'none';
type Face = { front: ReactNode; back?: ReactNode; flipped: boolean; tone: Tone };

const RADIUS = 28;
const BACK_COLORS = ['#FDE7C8', LT.accentTint];
// Rest poses of the cards behind: [rotate (deg), translateX, translateY, scale].
const POSE_1 = [-5, -8, 12, 0.95] as const;
const POSE_2 = [6, 10, 22, 0.9] as const;

const TONE_FACE: Record<Tone, { bg: string; border: string }> = {
  ok: { bg: '#ECFDF5', border: '#34D399' },
  bad: { bg: '#FFF7ED', border: '#FBBF24' },
  none: { bg: '#FFFFFF', border: LT.line },
};

export function WordCardDeck({
  cardKey,
  size,
  remaining,
  front,
  back,
  flipped = false,
  tone = 'none',
  onPress,
  accessibilityLabel,
}: {
  cardKey: string | number;
  size: number;
  /** Cards still to come after this one (how many wait behind it, at most two are drawn). */
  remaining: number;
  front: ReactNode;
  back?: ReactNode;
  flipped?: boolean;
  tone?: Tone;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  // 0 = the current card still sits where the first back card is; 1 = in front. Drives the whole stack.
  const rise = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(flipped ? 1 : 0)).current;
  const keyRef = useRef(cardKey);
  const lastFace = useRef<Face | null>(null);
  const [outgoing, setOutgoing] = useState<(Face & { id: number }) | null>(null);

  // A new card: throw the old one off and raise the next. Layout effect, so nothing paints in between.
  useLayoutEffect(() => {
    if (keyRef.current === cardKey) return;
    keyRef.current = cardKey;
    if (lastFace.current) setOutgoing({ ...lastFace.current, id: Date.now() });
    flip.setValue(0);
    rise.setValue(0);
    Animated.spring(rise, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }).start();
  }, [cardKey, flip, rise]);

  // The first card is dealt in from the deck too.
  useEffect(() => {
    Animated.spring(rise, { toValue: 1, friction: 7, tension: 70, delay: 60, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    Animated.timing(flip, {
      toValue: flipped ? 1 : 0,
      duration: 520,
      easing: Easing.out(Easing.back(1.1)),
      useNativeDriver: true,
    }).start();
  }, [flipped, flip]);

  // Remembered after each render: what the current card looks like, for when it has to fly off.
  useEffect(() => {
    lastFace.current = { front, back, flipped, tone };
  });

  const between = (a: number, b: number) => rise.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const betweenDeg = (a: number, b: number) => rise.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, `${b}deg`] });

  const card = { width: size, height: size, borderRadius: RADIUS };
  const face = TONE_FACE[tone];

  return (
    <View style={{ width: size, height: size + 26, alignSelf: 'center' }}>
      {remaining >= 2 ? (
        <Animated.View
          style={[
            styles.backCard,
            card,
            { backgroundColor: BACK_COLORS[1] },
            { transform: [{ translateX: POSE_2[1] }, { translateY: POSE_2[2] }, { rotate: `${POSE_2[0]}deg` }, { scale: POSE_2[3] }] },
          ]}
        />
      ) : null}
      {remaining >= 1 ? (
        <Animated.View
          style={[
            styles.backCard,
            card,
            { backgroundColor: BACK_COLORS[0] },
            {
              // Slides up from the second card's place as the deck moves on.
              transform: [
                { translateX: between(POSE_2[1], POSE_1[1]) },
                { translateY: between(POSE_2[2], POSE_1[2]) },
                { rotate: betweenDeg(POSE_2[0], POSE_1[0]) },
                { scale: between(POSE_2[3], POSE_1[3]) },
              ],
            },
          ]}
        />
      ) : null}

      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { height: size },
          {
            transform: [
              { translateX: between(POSE_1[1], 0) },
              { translateY: between(POSE_1[2], 0) },
              { rotate: betweenDeg(POSE_1[0], 0) },
              { scale: between(POSE_1[3], 1) },
            ],
          },
        ]}
      >
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={accessibilityLabel} style={card}>
          <FlipFaces flip={flip} size={size} front={front} back={back} faceStyle={{ backgroundColor: face.bg, borderColor: face.border }} />
        </Pressable>
      </Animated.View>

      {outgoing ? <FlyOff key={outgoing.id} face={outgoing} size={size} onDone={() => setOutgoing(null)} /> : null}
    </View>
  );
}

/** Front and back of the card, turned around the vertical axis by `flip` (0 front, 1 back). */
function FlipFaces({
  flip,
  size,
  front,
  back,
  faceStyle,
}: {
  flip: Animated.Value;
  size: number;
  front: ReactNode;
  back?: ReactNode;
  faceStyle: { backgroundColor: string; borderColor: string };
}) {
  const card = { width: size, height: size, borderRadius: RADIUS };
  const lift = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.05, 1] });
  // backfaceVisibility is not reliable on every Android phone: the hidden side is also faded out at the turn.
  const frontStyle = {
    opacity: flip.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] }),
    transform: [{ perspective: 1200 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }, { scale: lift }],
  };
  const backStyle = {
    opacity: flip.interpolate({ inputRange: [0, 0.5, 0.51, 1], outputRange: [0, 0, 1, 1] }),
    transform: [{ perspective: 1200 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] }) }, { scale: lift }],
  };
  return (
    <>
      <Animated.View style={[styles.face, card, frontStyle]}>{front}</Animated.View>
      {back ? <Animated.View style={[styles.face, styles.backFace, card, faceStyle, backStyle]}>{back}</Animated.View> : null}
    </>
  );
}

/** The card that was just finished, thrown off to the left with a little spin. */
function FlyOff({ face, size, onDone }: { face: Face; size: number; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 430, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tf = TONE_FACE[face.tone];
  const card = { width: size, height: size, borderRadius: RADIUS };
  const showBack = face.flipped && face.back;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { height: size },
        {
          opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 1.25] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.08] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-18deg'] }) },
          ],
        },
      ]}
    >
      <View style={[styles.face, card, showBack ? [styles.backFace, { backgroundColor: tf.bg, borderColor: tf.border }] : null]}>
        {showBack ? face.back : face.front}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backCard: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: LT.ink,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: LT.line,
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    shadowColor: LT.ink,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  backFace: { borderWidth: 3, borderBottomWidth: 6, padding: 18 },
});
