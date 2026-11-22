import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { mivoHomeImages } from '../../assets/images';
import { wordImage } from '../../assets/wordImages';
import { loc, type PathEpisode, type PathWord } from '../../data/path';
import { buildDrills } from '../../data/path/drills';
import { t } from '../../i18n';
import { playSfx } from '../../lib/sfx';
import { fonts, shadow } from '../../theme/tokens';
import { ExitButton } from './ExitButton';
import { LT } from './lessonTheme';
import { PartTrack } from './PartTrack';

const OPENING_MS = 3500;
const WORDS_MS = 2900;
const PARTS = () => [t("Kelimeler"), t("Dil bilgisi"), t("Pratik")];

function useTimedTransition(duration: number, onNext: () => void) {
  const reduced = useReducedMotion();
  const clock = useRef(new Animated.Value(0)).current;
  const done = useRef(false);
  const next = useRef(onNext);
  next.current = onNext;

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    next.current();
  }, []);

  useEffect(() => {
    const animation = Animated.timing(clock, { toValue: duration, duration, easing: Easing.linear, useNativeDriver: true });
    if (!reduced) animation.start();
    const timer = setTimeout(finish, duration);
    return () => {
      clearTimeout(timer);
      animation.stop();
    };
  }, [clock, duration, finish, reduced]);

  return { clock, finish, reduced };
}

function appear(clock: Animated.Value, start: number, end: number, reduced: boolean) {
  if (reduced) return undefined;
  return {
    opacity: clock.interpolate({ inputRange: [start, end], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: clock.interpolate({ inputRange: [start, end], outputRange: [12, 0], extrapolate: 'clamp' }) }],
  };
}

function TransitionBackdrop({ tone }: { tone: 'peach' | 'gold' }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={tone === 'peach' ? ['#FFE3D8', '#FFF5F0', LT.floor] : ['#FFF6DD', '#FFFCF3', LT.floor]}
      locations={[0, 0.32, 0.77]}
      style={StyleSheet.absoluteFill}
    />
  );
}

function Star({ earned, active, size }: { earned?: boolean; active?: boolean; size: number }) {
  return (
    <View style={[styles.star, { width: size, height: size, borderRadius: size / 2 }, earned && styles.starEarned, active && styles.starActive]}>
      <Ionicons name={earned ? 'star' : 'star-outline'} size={Math.round(size * 0.47)} color={earned ? LT.gold : active ? LT.ink : LT.muted} />
    </View>
  );
}

function WordThumb({ word, size }: { word: PathWord; size: number }) {
  const art = wordImage(word.en);
  return (
    <View style={[styles.thumb, { width: size, height: size, borderRadius: Math.round(size * 0.28) }]}>
      {art ? <Image source={art} style={styles.thumbImage} /> : (
        <Text style={styles.thumbWord} numberOfLines={2} adjustsFontSizeToFit>{word.en}</Text>
      )}
    </View>
  );
}

function MivoNote({ text, peach = false }: { text: string; peach?: boolean }) {
  return (
    <View style={styles.mivoRow}>
      <Image source={mivoHomeImages.fab} style={styles.mivoFace} />
      <View style={[styles.mivoBubble, peach && styles.mivoBubblePeach]}>
        <Text style={styles.mivoText}>{text}</Text>
      </View>
    </View>
  );
}

export function EpisodeOpening({ episode, level, art, note, onNext }: {
  episode: PathEpisode; level: string; art?: number; note: string; onNext: () => void;
}) {
  const { height, width } = useWindowDimensions();
  const { clock, finish, reduced } = useTimedTransition(OPENING_MS, onNext);
  const artSize = Math.min(198, Math.max(112, Math.round(height * 0.23)), width * 0.49);
  const thumbSize = Math.min(52, Math.floor((width - 82) / 5));
  const words = episode.words.slice(0, 5);
  const coverRange = [0, 540, OPENING_MS - 320, OPENING_MS];
  const coverMotion = reduced ? undefined : {
    opacity: clock.interpolate({ inputRange: coverRange, outputRange: [0.56, 1, 1, 0], extrapolate: 'clamp' }),
    transform: [
      { translateY: clock.interpolate({ inputRange: coverRange, outputRange: [0, 0, 0, -50], extrapolate: 'clamp' }) },
      { scale: clock.interpolate({ inputRange: coverRange, outputRange: [0.38, 1, 1, 0.28], extrapolate: 'clamp' }) },
    ],
  };

  return (
    <SafeAreaView style={styles.screen}>
      <TransitionBackdrop tone="peach" />
      <ScrollView contentContainerStyle={styles.openingScroll} showsVerticalScrollIndicator={false}>
        <Pressable
          style={styles.opening}
          onPress={finish}
          accessibilityRole="button"
          accessibilityLabel={`${loc(episode.title)}. ${t("Açılışı atla")}`}
          accessibilityHint={t("Dokun, hemen başla")}
        >
          <View style={[styles.artStage, { height: artSize * 1.2 }]}>
            {reduced ? null : [100, 470].map((delay) => (
              <Animated.View key={delay} style={[styles.ripple, {
                width: artSize, height: artSize, borderRadius: artSize / 2,
                opacity: clock.interpolate({ inputRange: [delay, delay + 270, delay + 1480], outputRange: [0, 0.56, 0], extrapolate: 'clamp' }),
                transform: [{ scale: clock.interpolate({ inputRange: [delay, delay + 1480], outputRange: [0.88, 1.53], extrapolate: 'clamp' }) }],
              }]} />
            ))}
            <Animated.View style={[styles.artFrame, { width: artSize, height: artSize, borderRadius: artSize / 2 }, coverMotion]}>
              <Image source={art ?? mivoHomeImages.lessonGuide} style={styles.artImage} resizeMode={art ? 'cover' : 'contain'} />
            </Animated.View>
          </View>

          <Animated.View style={[styles.center, appear(clock, 430, 850, reduced)]}>
            <Text style={styles.kicker}>{level} · {t("Bölüm {{n}}", { n: episode.number })} · {t("~{{n}} dk", { n: episode.minutes })}</Text>
            <Text accessibilityRole="header" style={styles.title}>{loc(episode.title)}</Text>
            <Text style={[styles.grammar, styles.openingGrammar]}>{loc(episode.grammar)}</Text>
          </Animated.View>

          {words.length ? (
            <Animated.View style={[styles.preview, appear(clock, 880, 1260, reduced)]}>
              <Text style={styles.previewLabel}>{t("Bu bölümde öğreneceğin kelimeler")}</Text>
              <View style={styles.thumbs}>
                {words.map((word, index) => (
                  <Animated.View key={word.en} style={appear(clock, 960 + index * 90, 1300 + index * 90, reduced)}>
                    <WordThumb word={word} size={thumbSize} />
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          ) : null}

          <Animated.View style={[styles.parts, appear(clock, 1470, 1830, reduced)]}>
            {PARTS().map((label, index) => (
              <View key={label} style={styles.part}>
                {index ? <View style={styles.partLine} /> : null}
                <Star active={index === 0} size={36} />
                <Text style={[styles.partLabel, index === 0 && styles.partLabelActive]}>{label}</Text>
              </View>
            ))}
          </Animated.View>

          {note ? (
            <Animated.View style={appear(clock, 1870, 2240, reduced)}>
              <MivoNote text={note} peach />
            </Animated.View>
          ) : null}

          <View style={styles.openingFooter}>
            <View style={styles.timerTrack}>
              <Animated.View style={[styles.timerFill, !reduced && {
                transform: [{ translateX: clock.interpolate({ inputRange: [0, OPENING_MS], outputRange: [-150, 0], extrapolate: 'clamp' }) }],
              }]} />
            </View>
            <Text style={styles.tapHint}>{t("Dokun, hemen başla")}</Text>
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function TransitionHeader({ part, value, onExit }: { part: number; value: number; onExit: () => void }) {
  return (
    <View style={styles.header}>
      <ExitButton inline confirm={false} onExit={onExit} />
      <PartTrack part={part} value={value} partsDone={part} run={0} shineKey={0} />
      <View style={styles.headerSpace} />
    </View>
  );
}

export function WordsToGrammar({ episode, earned, onNext, onExit }: {
  episode: PathEpisode; earned: boolean; onNext: () => void; onExit: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const { clock, finish, reduced } = useTimedTransition(WORDS_MS, onNext);
  const [landed, setLanded] = useState(reduced);
  const [wordCount, setWordCount] = useState(0);
  const totalWords = episode.words.length;
  useEffect(() => {
    if (reduced) return;
    const landing = setTimeout(() => setLanded(true), 1980);
    const sound = earned ? setTimeout(() => playSfx('star'), 930) : undefined;
    const counts = Array.from({ length: Math.min(totalWords, 5) }, (_, index) =>
      setTimeout(() => setWordCount(Math.ceil((index + 1) * totalWords / Math.min(totalWords, 5))), 1130 + index * 92)
    );
    return () => {
      clearTimeout(landing);
      if (sound !== undefined) clearTimeout(sound);
      counts.forEach(clearTimeout);
    };
  }, [earned, reduced, totalWords]);

  const words = episode.words.slice(0, 5);
  const size = Math.min(56, Math.floor((width - 88) / 5));
  const starFlight = reduced ? undefined : {
    opacity: clock.interpolate({ inputRange: [0, 740, 960, 1610, 2040], outputRange: [0, 0, 1, 1, 0], extrapolate: 'clamp' }),
    transform: [
      { translateX: clock.interpolate({ inputRange: [0, 1610, 2040], outputRange: [0, 0, -Math.min(width, 480) * 0.24], extrapolate: 'clamp' }) },
      { translateY: clock.interpolate({ inputRange: [0, 1610, 2040], outputRange: [0, 0, -Math.min(240, height * 0.31)], extrapolate: 'clamp' }) },
      { scale: clock.interpolate({ inputRange: [0, 740, 1030, 1610, 2040], outputRange: [0.42, 0.42, 1.06, 1, 0.16], extrapolate: 'clamp' }) },
    ],
  };

  return (
    <SafeAreaView style={styles.screen}>
      <TransitionBackdrop tone="gold" />
      <TransitionHeader part={landed ? 1 : 0} value={landed ? 0.07 : 1} onExit={onExit} />
      <Pressable style={styles.wordsTransition} onPress={finish} accessibilityRole="button" accessibilityLabel={t("Geçişi atla")}>
        <View style={styles.wordsArena}>
          {reduced ? null : (
            <View style={styles.thumbs}>
              {words.map((word, index) => (
                <Animated.View key={word.en} style={{
                  opacity: clock.interpolate({ inputRange: [0, 220 + index * 70, 560, 970], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                  transform: [
                    { translateX: clock.interpolate({ inputRange: [550, 970], outputRange: [0, ((words.length - 1) / 2 - index) * (size + 8)], extrapolate: 'clamp' }) },
                    { scale: clock.interpolate({ inputRange: [0, 260 + index * 70, 560, 970], outputRange: [0.55, 1, 1, 0.28], extrapolate: 'clamp' }) },
                  ],
                }}>
                  <WordThumb word={word} size={size} />
                </Animated.View>
              ))}
            </View>
          )}
          <Animated.View style={starFlight ? [styles.flyingStar, starFlight] : undefined}>
            <Star earned size={90} />
          </Animated.View>
        </View>

        <View style={styles.wordsCopy}>
          {reduced || landed ? (
            <Animated.View style={[styles.center, appear(clock, 1940, 2250, reduced)]}>
              <Text style={styles.title}>{t("Şimdi bu kelimelerle cümle kuralım")}</Text>
              <Text style={styles.grammar}>{t("Dil bilgisi")} · {loc(episode.grammar)}</Text>
            </Animated.View>
          ) : (
            <Animated.View style={[styles.center, appear(clock, 1000, 1230, reduced)]}>
              <Text style={styles.title}>{t("Kelimeler tamam")}</Text>
              {totalWords ? <Text style={styles.wordCount}>{t("{{n}} kelime", { n: wordCount })}</Text> : null}
            </Animated.View>
          )}
        </View>
        <Text style={[styles.tapHint, styles.wordsHint]}>{t("Dokun, hemen geç")}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

export function PracticeCheckpoint({ episode, minutes, stars, newlyEarned, unlockLabel, onNext, onLater }: {
  episode: PathEpisode; minutes: number; stars: number; newlyEarned: boolean; unlockLabel?: string; onNext: () => void; onLater: () => void;
}) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const entrance = useRef(new Animated.Value(0)).current;
  const continued = useRef(false);
  const [showSaved, setShowSaved] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const animation = Animated.timing(entrance, { toValue: 1000, duration: 1000, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    const sound = newlyEarned ? setTimeout(() => playSfx('star'), 360) : undefined;
    return () => {
      animation.stop();
      if (sound !== undefined) clearTimeout(sound);
    };
  }, [entrance, newlyEarned, reduced]);

  const drills = buildDrills(episode);
  const chips = [
    { shown: drills.some((drill) => drill.kind === 'read'), label: t("Hikâyeyi oku"), icon: 'book-outline', tint: LT.accentTint, ink: LT.peachInk },
    { shown: drills.some((drill) => drill.kind === 'dictation' || drill.kind === 'listenOrder'), label: t("Dinle ve yaz"), icon: 'ear-outline', tint: LT.lavTint, ink: LT.lavInk },
    { shown: drills.some((drill) => drill.kind === 'translate'), label: t("Çevir"), icon: 'language-outline', tint: LT.okTint, ink: LT.okInk },
    { shown: true, label: t("Mivo ile söyle"), icon: 'mic-outline', tint: LT.badTint, ink: LT.badInk },
  ] as const;
  const go = useCallback((action: () => void) => {
    if (continued.current) return;
    continued.current = true;
    action();
  }, []);
  useEffect(() => {
    if (!showSaved) return;
    const timer = setTimeout(() => go(onLater), 1400);
    return () => clearTimeout(timer);
  }, [go, onLater, showSaved]);
  const later = () => {
    if (stars === 2) setShowSaved(true);
    else go(onLater);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <TransitionBackdrop tone="gold" />
      <TransitionHeader part={2} value={0} onExit={() => go(onLater)} />
      <ScrollView contentContainerStyle={styles.checkpointScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.checkpoint}>
          <View style={styles.checkpointStars}>
            {[0, 1, 2].map((index) => (
              <Animated.View key={index} style={index === 1 && newlyEarned && !reduced ? {
                transform: [{ scale: entrance.interpolate({ inputRange: [0, 280, 510, 750], outputRange: [0.82, 0.82, 1.14, 1], extrapolate: 'clamp' }) }],
              } : undefined}>
                <Star earned={index < stars} active={index === 2 && stars < 3} size={62} />
              </Animated.View>
            ))}
          </View>
          <View style={styles.center}>
            <Text accessibilityRole="header" style={styles.title}>{t("Dil bilgisi tamam!")}</Text>
            <Text style={styles.checkpointSub}>{stars < 3 ? t("İki yıldız cebinde. Bir tane kaldı.") : t("Bu bölümün tüm yıldızları cebinde.")}</Text>
            {unlockLabel ? (
              <Animated.View style={[styles.unlock, appear(entrance, 350, 620, reduced)]}>
                <Ionicons name="lock-open-outline" size={17} color={LT.okInk} />
                <Text style={styles.unlockText}>{unlockLabel}</Text>
              </Animated.View>
            ) : null}
          </View>

          <Animated.View style={appear(entrance, 430, 690, reduced)}>
            <MivoNote text={t("Son durak pratik. Yaklaşık {{n}} dakika sürer. Sesli alıştırma için mikrofonu kullanabilirsin.", { n: minutes })} />
          </Animated.View>

          <Animated.View style={[styles.activities, appear(entrance, 540, 840, reduced)]}>
            <Text style={styles.activityTitle}>{t("Pratikte neler var")}</Text>
            <View style={styles.chips}>
              {chips.filter((chip) => chip.shown).map((chip) => (
                <View key={chip.label} style={[styles.chip, { width: width < 350 ? '100%' : '48.5%' }]}>
                  <View style={[styles.chipIcon, { backgroundColor: chip.tint }]}>
                    <Ionicons name={chip.icon} size={17} color={chip.ink} />
                  </View>
                  <Text style={styles.chipLabel}>{chip.label}</Text>
                </View>
              ))}
            </View>
          </Animated.View>

          <View style={styles.actions}>
            <Pressable onPress={() => go(onNext)} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
              <Ionicons name="mic-outline" size={17} color="#FFFFFF" />
              <Text style={styles.primaryText}>{t("Pratiğe geç")} · {t("~{{n}} dk", { n: minutes })}</Text>
            </Pressable>
            <Pressable onPress={later} accessibilityRole="button" style={styles.later}>
              <Text style={styles.laterText}>{t("Sonra devam ederim")}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <Modal visible={showSaved} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={() => go(onLater)}>
        <Pressable style={styles.savedShade} onPress={() => go(onLater)} accessibilityRole="button" accessibilityLabel={t("Kaldığın yer kaydedildi")}>
          <View style={styles.savedSheet}>
            <View style={styles.savedIcon}><Ionicons name="checkmark" size={22} color={LT.okInk} /></View>
            <Text style={styles.savedTitle}>{t("Kaldığın yer kaydedildi")}</Text>
            <Text style={styles.checkpointSub}>{t("Bugün ekranından pratiğe devam edebilirsin.")}</Text>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LT.floor },
  openingScroll: { flexGrow: 1 },
  opening: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', padding: 22, paddingTop: 14, gap: 16 },
  artStage: { alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', borderWidth: 1.5, borderColor: '#F7A78E' },
  artFrame: { borderWidth: 8, borderColor: LT.accentLine, backgroundColor: LT.accentTint, overflow: 'hidden' },
  artImage: { width: '100%', height: '100%' },
  center: { alignItems: 'center', gap: 7 },
  kicker: { color: LT.peachInk, fontFamily: fonts.headingBold, fontSize: 11, letterSpacing: 0.9, textAlign: 'center', textTransform: 'uppercase' },
  title: { color: LT.ink, fontFamily: fonts.headingBold, fontSize: 29, letterSpacing: -0.8, textAlign: 'center' },
  grammar: { backgroundColor: LT.accentTint, color: LT.peachInk, textAlign: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, fontFamily: fonts.headingSemiBold, fontSize: 13 },
  openingGrammar: { backgroundColor: LT.floor },
  preview: { gap: 9, alignItems: 'center' },
  previewLabel: { color: LT.muted, fontFamily: fonts.bodyMedium, textAlign: 'center', fontSize: 12 },
  thumbs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  thumb: { backgroundColor: '#F6EBDD', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  thumbImage: { width: '100%', height: '100%' },
  thumbWord: { color: LT.ink, fontFamily: fonts.bodyMedium, fontSize: 10, paddingHorizontal: 3, textAlign: 'center' },
  parts: { flexDirection: 'row', alignSelf: 'stretch', paddingHorizontal: 8 },
  part: { flex: 1, alignItems: 'center', gap: 6 },
  partLine: { position: 'absolute', left: '-13%', top: 17, width: '26%', height: 2, backgroundColor: '#EAD9D2' },
  partLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: LT.muted, textAlign: 'center' },
  partLabelActive: { fontFamily: fonts.headingBold, color: LT.ink },
  star: { backgroundColor: LT.floor, alignItems: 'center', justifyContent: 'center' },
  starEarned: { backgroundColor: LT.goldTint },
  starActive: { borderWidth: 2, borderColor: LT.ink },
  mivoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mivoFace: { width: 42, height: 42, borderRadius: 21, backgroundColor: LT.accentTint },
  mivoBubble: { flex: 1, backgroundColor: LT.surfaceAlt, borderRadius: 16, borderTopLeftRadius: 5, paddingVertical: 10, paddingHorizontal: 12 },
  mivoBubblePeach: { backgroundColor: LT.floor, ...shadow.card },
  mivoText: { color: LT.body, fontFamily: fonts.bodyRegular, fontSize: 14 },
  openingFooter: { marginTop: 'auto', alignItems: 'center', gap: 8, paddingTop: 8, paddingBottom: 3 },
  timerTrack: { width: 150, height: 3, backgroundColor: LT.line, overflow: 'hidden', borderRadius: 2 },
  timerFill: { height: '100%', width: '100%', backgroundColor: LT.ink, borderRadius: 2 },
  tapHint: { color: LT.muted, textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 12 },
  header: { flexDirection: 'row', gap: 10, alignItems: 'center', width: '100%', maxWidth: 516, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 4 },
  headerSpace: { width: 38 },
  wordsTransition: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 76 },
  wordsArena: { height: 120, alignItems: 'center', justifyContent: 'center' },
  flyingStar: { position: 'absolute', alignSelf: 'center' },
  wordsCopy: { minHeight: 124, justifyContent: 'flex-start', marginTop: 16 },
  wordCount: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: '#875600', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: LT.goldTint },
  wordsHint: { position: 'absolute', bottom: 19, alignSelf: 'center' },
  checkpointScroll: { flexGrow: 1 },
  checkpoint: { flexGrow: 1, maxWidth: 480, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 10, paddingTop: 20, gap: 18 },
  checkpointStars: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  checkpointSub: { color: LT.muted, textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 14 },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, backgroundColor: LT.okTint, paddingHorizontal: 11, paddingVertical: 7, marginTop: 5 },
  unlockText: { flexShrink: 1, color: LT.okInk, fontFamily: fonts.headingSemiBold, fontSize: 13 },
  activities: { gap: 9 },
  activityTitle: { fontFamily: fonts.headingSemiBold, color: LT.muted, fontSize: 11, letterSpacing: 0.95, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: 8, borderWidth: 1, borderColor: LT.lineSoft, borderRadius: 12, backgroundColor: LT.floor },
  chipIcon: { width: 29, height: 29, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 13, color: LT.ink },
  actions: { marginTop: 'auto', paddingTop: 8, gap: 4 },
  primary: { backgroundColor: LT.ink, minHeight: 54, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { flexShrink: 1, color: '#FFFFFF', fontFamily: fonts.headingBold, fontSize: 15, textAlign: 'center' },
  later: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 8 },
  laterText: { color: LT.muted, fontFamily: fonts.headingSemiBold, fontSize: 14, textAlign: 'center' },
  savedShade: { flex: 1, backgroundColor: '#11111155', justifyContent: 'flex-end' },
  savedSheet: { width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: LT.floor, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 44, alignItems: 'center', gap: 8 },
  savedIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: LT.okTint },
  savedTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: LT.ink, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
