import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lottieAnims } from '../../assets/lottie';
import { wordImage } from '../../assets/wordImages';
import type { PathWord } from '../../data/path';
import { t } from '../../i18n';
import { playSfx } from '../../lib/sfx';
import { colors, fonts, neutral, shadow } from '../../theme/tokens';
import { LottieMoment } from '../LottieMoment';
import { FadeIn, PopIn, usePop, useShake } from './anim';
import { LT } from './lessonTheme';

/**
 * The pieces every path step is built from (lesson and word steps): the progress bar, the step head, answer buttons,
 * the answer panel that rises from the bottom, the next button and the XP counter.
 */

export const shuffle = <T,>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const PART_NAMES = () => [t("Kelimeler"), t("Dil bilgisi"), t("Pratik")];

/** The progress bar of the part being played; it slides to its new value. */
export function Bar({ value }: { value: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0.04, Math.min(1, value)), duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, v]);
  return (
    <View style={kitStyles.bar}>
      <Animated.View style={[kitStyles.barFill, { width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

/** Title row of a step; `art` adds the episode picture as a small circle on the right. */
/**
 * Title of a step: the part's name (and the step's tag) in small caps, then the title; `art` puts the episode picture
 * on the left, `right` adds a button on the right.
 */
export function StepHead({
  title,
  sub,
  art,
  tag,
  right,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  sub?: string;
  art?: number;
  tag?: string;
  right?: React.ReactNode;
}) {
  const part = useContext(PartCtx);
  const kicker = [PART_NAMES()[part], tag].filter(Boolean).join(' · ');
  return (
    <View style={kitStyles.stepHead}>
      {art ? <Image source={art} style={kitStyles.headArt} resizeMode="cover" /> : null}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={kitStyles.stepKicker}>{kicker}</Text>
        <Text style={kitStyles.stepTitle}>{title}</Text>
        {sub ? <Text style={kitStyles.stepSub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Pictures of the lesson words in a sentence, as a hint (no labels, so they never give the spelling away). */
export function PicStrip({ words, label }: { words: PathWord[]; label?: string }) {
  const pics = words.filter((w) => wordImage(w.en));
  if (pics.length === 0) return null;
  return (
    <View style={kitStyles.picStrip}>
      {label ? <Text style={kitStyles.picStripLabel}>{label}</Text> : null}
      <View style={kitStyles.picStripRow}>
        {pics.map((w, i) => (
          <PopIn key={w.en} delay={120 + i * 90} style={[kitStyles.picStripItem, shadow.card]}>
            <Image source={wordImage(w.en)} style={kitStyles.picStripImg} resizeMode="cover" />
          </PopIn>
        ))}
      </View>
    </View>
  );
}

export function NextButton({ label, onPress, disabled, tone = 'brand' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'brand' | 'ok' | 'bad' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        kitStyles.next,
        tone === 'ok' && kitStyles.nextOk,
        tone === 'bad' && kitStyles.nextBad,
        disabled && kitStyles.nextOff,
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
      accessibilityRole="button"
    >
      <Text style={kitStyles.nextText}>{label}</Text>
    </Pressable>
  );
}

/** One answer button: it springs when it is the right one and shakes when it was a wrong pick. */
/** One answer button, built like a key: it springs when it is the right one and shakes when it was a wrong pick. */
export function Choice({
  label,
  state,
  index,
  pill,
  grid,
  onPress,
}: {
  label: string;
  state: 'idle' | 'ok' | 'bad' | 'dim';
  index: number;
  pill?: boolean;
  /** Half the row wide (two answers side by side). */
  grid?: boolean;
  onPress: () => void;
}) {
  const shake = useShake();
  const pop = usePop();
  useEffect(() => {
    if (state === 'ok') pop.pop();
    if (state === 'bad') shake.shake();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const marked = state === 'ok' || state === 'bad';
  const ink = state === 'ok' ? LT.okInk : state === 'bad' ? LT.badInk : LT.ink;
  return (
    <FadeIn delay={80 + index * 60} style={grid ? kitStyles.gridCell : undefined}>
      <Animated.View style={shake.style}>
        <Animated.View style={pop.style}>
          <Pressable
            onPress={onPress}
            style={({ pressed }) => [
              pill ? kitStyles.pill : grid ? kitStyles.keyTile : kitStyles.option,
              state === 'ok' && kitStyles.optionOk,
              state === 'bad' && kitStyles.optionBad,
              state === 'dim' && kitStyles.optionDim,
              pressed && !marked && { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
            ]}
            accessibilityRole="button"
          >
            <Text style={[pill || grid ? kitStyles.pillText : kitStyles.optionText, { color: ink }]}>{label}</Text>
            {marked && !pill && !grid ? <Ionicons name={state === 'ok' ? 'checkmark-circle' : 'close-circle'} size={22} color={ink} /> : null}
          </Pressable>
        </Animated.View>
      </Animated.View>
    </FadeIn>
  );
}

/** The panel that slides in after an answer: right / not quite, a line under it, and the way on. */
export type SheetApi = { set: (node: React.ReactNode | null) => void };
/** Lets an answer panel deep inside a step rise over the bottom of the lesson screen instead of the scroll content. */
export const SheetCtx = createContext<SheetApi | null>(null);
/** The part being played (0 words, 1 grammar, 2 practice): step heads name it above their title. */
export const PartCtx = createContext(0);

/** Shows the current answer panel fixed at the bottom of the screen, above the home indicator. */
export function SheetHost({ api, bottomInset }: { api: React.MutableRefObject<SheetApi>; bottomInset: number }) {
  const [node, setNode] = useState<React.ReactNode | null>(null);
  api.current.set = setNode;
  if (!node) return null;
  return (
    <View pointerEvents="box-none" style={kitStyles.sheetHost}>
      {node}
    </View>
  );
}

/** Rises from below with a soft spring. */
export function SheetIn({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 9, tension: 80, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [140, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * The answer panel: right / not quite, a line under it, and the way on. In a lesson it rises over the bottom of the
 * screen (SheetCtx) and leaves a gap of its height in the page, so the page never jumps; elsewhere it sits inline.
 */
export function Feedback(props: { ok: boolean; helped?: boolean; sub?: string; label: string; onNext: () => void }) {
  const sheet = useContext(SheetCtx);
  const panel = <FeedbackPanel {...props} floating={!!sheet} />;
  useEffect(() => {
    sheet?.set(panel);
  });
  useEffect(
    () => () => sheet?.set(null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  return sheet ? <View style={{ height: 190 }} /> : panel;
}

export function FeedbackPanel({ ok, helped, sub, label, onNext, floating }: { ok: boolean; helped?: boolean; sub?: string; label: string; onNext: () => void; floating: boolean }) {
  const insets = useSafeAreaInsets();
  // `helped`: finished, but with hints or several slips. Not a mistake: a warm amber note instead of a red cross.
  const tone = ok ? 'ok' : helped ? 'help' : 'bad';
  const praise = useMemo(() => {
    const lines =
      tone === 'ok'
        ? [t("Doğru!"), t("Harika!"), t("Süper!"), t("Aynen böyle!")]
        : tone === 'help'
          ? [t("Tamamladın!"), t("Yardımla tamam!"), t("Güzel, bir dahakine kendin!")]
          : [t("Tam değil"), t("Olsun, devam!"), t("Az kaldı!")];
    return lines[Math.floor(Math.random() * lines.length)];
  }, [tone]);

  useEffect(() => {
    playSfx(tone === 'bad' ? 'wrong' : 'correct');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const Wrap = floating ? SheetIn : FadeIn;
  return (
    <Wrap style={[kitStyles.feedback, floating && [kitStyles.feedbackFloating, { paddingBottom: Math.max(insets.bottom, 16) + 14 }], tone === 'ok' ? kitStyles.feedbackOk : tone === 'help' ? kitStyles.feedbackHelp : kitStyles.feedbackBad]}>
      <View style={kitStyles.feedbackRow}>
        {tone === 'ok' ? (
          // A right answer: a white tick draws itself on the green disc
          <PopIn style={[kitStyles.feedbackIcon, kitStyles.feedbackIconOk]}>
            <LottieMoment source={lottieAnims.checkWhite} size={58} />
          </PopIn>
        ) : (
          <PopIn style={[kitStyles.feedbackIcon, { backgroundColor: tone === 'help' ? colors.warning : colors.error }]}>
            <Ionicons name={tone === 'help' ? 'bulb' : 'close'} size={22} color={neutral.white} />
          </PopIn>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[kitStyles.feedbackTitle, { color: tone === 'ok' ? '#14532D' : tone === 'help' ? '#B45309' : '#9F1239' }]}>{praise}</Text>
          {sub ? <Text style={kitStyles.feedbackSub}>{sub}</Text> : null}
        </View>
      </View>
      <NextButton label={label} onPress={onNext} tone={tone === 'ok' ? 'ok' : tone === 'help' ? 'brand' : 'bad'} />
    </Wrap>
  );
}

/** A number that counts up from 0 (the XP won). */
export function CountUp({ to, delay = 0, style }: { to: number; delay?: number; style?: StyleProp<TextStyle> }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let frame = 0;
    const steps = 18;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        frame += 1;
        setN(Math.round((to * frame) / steps));
        if (frame >= steps && timer) clearInterval(timer);
      }, 45);
    }, delay);
    return () => {
      clearTimeout(start);
      if (timer) clearInterval(timer);
    };
  }, [to, delay]);
  return <Text style={style}>+{n}</Text>;
}

export const kitStyles = StyleSheet.create({
  bar: { flex: 1, height: 12, borderRadius: 6, backgroundColor: LT.line, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: '#FBBF24' },
  sheetHost: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepTitle: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: LT.ink },
  stepSub: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: LT.muted },
  next: { backgroundColor: LT.ink, borderRadius: 28, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: 4, paddingHorizontal: 20 },
  nextOk: { backgroundColor: LT.ok },
  nextBad: { backgroundColor: LT.bad },
  nextOff: { backgroundColor: LT.surfaceAlt },
  nextText: { fontFamily: fonts.headingBold, fontSize: 16, color: neutral.white },
  feedback: { borderRadius: 22, padding: 16, gap: 14, borderWidth: 1.5 },
  feedbackFloating: { borderRadius: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 0, paddingHorizontal: 20, paddingTop: 22, gap: 16, shadowColor: neutral.black, shadowOpacity: 0.1, shadowRadius: 22, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
  feedbackOk: { backgroundColor: LT.okTint, borderColor: '#BBF7D0' },
  feedbackBad: { backgroundColor: LT.badTint, borderColor: '#FECDD3' },
  feedbackHelp: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  feedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  feedbackIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  feedbackIconOk: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.success, overflow: 'hidden' },
  feedbackTitle: { fontFamily: fonts.headingBold, fontSize: 20 },
  feedbackSub: { fontFamily: fonts.bodyMedium, fontSize: 15, color: LT.body, marginTop: 2 },
  pickMeaning: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, color: LT.ink, textAlign: 'center', padding: 16 },
  deckImg: { width: '100%', height: '100%' },
  cardBack: { alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%' },
  cardBackImg: { width: 92, height: 92, borderRadius: 22, marginBottom: 4 },
  cardBackWord: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  cardBackMeaning: { fontFamily: fonts.bodyMedium, fontSize: 18, color: LT.body, textAlign: 'center' },
  cardBackPlay: { marginTop: 6, width: 38, height: 38, borderRadius: 19, backgroundColor: LT.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  headArt: { width: 46, height: 46, borderRadius: 14, backgroundColor: LT.accentTint },
  picStrip: { alignItems: 'center', gap: 6 },
  picStripLabel: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: LT.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
  picStripRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  picStripItem: { width: 84, height: 84, borderRadius: 22, backgroundColor: neutral.white, borderWidth: 2, borderColor: LT.accentTint, overflow: 'hidden' },
  picStripImg: { width: '100%', height: '100%' },
  learnWord: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  learnMeaning: { fontFamily: fonts.bodyMedium, fontSize: 18, color: LT.muted, textAlign: 'center', marginTop: 2 },
  learnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  learnPlay: { width: 44, height: 44, borderRadius: 22, backgroundColor: LT.accentTint, alignItems: 'center', justifyContent: 'center' },
  learnDots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  learnDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: LT.line },
  learnDotOn: { width: 22, backgroundColor: LT.accent },
  learnDotDone: { backgroundColor: LT.accentLine },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: neutral.white, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 18, borderWidth: 1.5, borderBottomWidth: 4, borderColor: LT.line },
  optionOk: { backgroundColor: LT.okTint, borderColor: LT.ok },
  optionBad: { backgroundColor: LT.badTint, borderColor: LT.bad },
  optionDim: { opacity: 0.45 },
  optionText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 16, color: LT.ink },
  pill: { alignItems: 'center', justifyContent: 'center', backgroundColor: neutral.white, borderRadius: 25, height: 50, paddingHorizontal: 18, borderWidth: 1.5, borderBottomWidth: 3, borderColor: LT.line },
  pillText: { fontFamily: fonts.headingBold, fontSize: 17, color: LT.ink },
  stepKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1, color: LT.muted, textTransform: 'uppercase' },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  gridCell: { width: '48.5%' },
  keyTile: { height: 62, alignItems: 'center', justifyContent: 'center', backgroundColor: neutral.white, borderRadius: 18, borderWidth: 1.5, borderBottomWidth: 4, borderColor: LT.line, paddingHorizontal: 10 },
});
