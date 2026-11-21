import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { mivoHomeImages, mivoVoiceImages, partBadgeImages } from '../assets/images';
import { wordImage } from '../assets/wordImages';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { LottieMoment } from '../components/LottieMoment';
import { lottieAnims } from '../assets/lottie';
import { useNavigation } from '@react-navigation/native';
import { FadeIn, PageIn, PopIn, useLoop, usePop, useShake } from '../components/path/anim';
import { SpeakerAvatar } from '../components/path/SpeakerAvatar';
import { castOf } from '../assets/cast';
import { ExitButton } from '../components/path/ExitButton';
import { PartTrack } from '../components/path/PartTrack';
import { BoldText } from '../components/path/BoldText';
import { WordMatch } from '../components/path/WordMatch';
import { WordCardDeck } from '../components/path/WordCardDeck';
import { ComboToast, RewardLayer } from '../components/path/LessonStage';
import { StarBuddy, type BuddyStage } from '../components/path/StarBuddy';
import { MivoFace } from '../components/MivoFace';
import { mivoReact } from '../lib/mivoBus';
import { ROLE_COLORS, TapSentenceOrder } from '../components/reading/TapSentenceOrder';
import { ACTIVITY_XP } from '../constants/xp';
import { findStep, flatSteps, gloss, loc, PATH_LEVELS, type Loc, type PathEpisode, type PathPractice, type PathQuestion, type PathSentence, type PathTable, type PathWord } from '../data/path';
import { bare, buildDrills, lessonWordsIn, mivoSentence, sameSentence, sentenceRoles, type WordRole } from '../data/path/drills';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { t } from '../i18n';
import { api, ApiError } from '../lib/api';
import { haptics } from '../lib/haptics';
import { postQueued } from '../lib/outbox';
import { stepArt } from '../lib/pathArt';
import { nextStepOf, preloadStep } from '../lib/pathPreload';
import { usePathVoice, warmTexts } from '../lib/pathVoice';
import { playSfx, preloadSfx, useSfxMuted } from '../lib/sfx';
import { closeWord, tokens } from '../lib/speechMatch';
import { noteLessonFinished } from '../lib/storeReview';
import { offerProAfterFirstLesson } from '../lib/proOffer';
import { trackEvent } from '../lib/analytics';
import { loadPathProgress, recordPart, starsOf } from '../lib/pathProgress';
import type { PathLessonScreenProps } from '../navigation/types';
import { colors, fonts, shadow, spacing } from '../theme/tokens';
import type { ProfileOut, TranscribeResponse, VocabCardOut } from '../types/api';
import { KeyboardScroll } from '../components/KeyboardSafe';
import { LT } from '../components/path/lessonTheme';

/**
 * A reading lesson of the new path, in three parts with one star each (like chapters you can stop between):
 *   ⭐1 Words: pick the picture, match, type the word on a keyboard with only its letters, save them for review.
 *   ⭐2 Grammar: Mivo's note, the pattern table with a gap, sentence building with the new words.
 *   ⭐3 Practice: Maya's episode in short pieces between listening, translation and matching drills, then
 *      Mivo's say-it-with-me (each word, then the sentence).
 * The cover opens the episode picture full width with the three parts as stops; one progress strip (PartTrack) runs
 * through the whole lesson. Each part starts with a one-second title and ends with a card rising from the bottom.
 * Two parts open the next lesson; finishing a part records its star.
 */
type Phase = 'pick' | 'match' | 'listen' | 'type' | 'save' | 'tip' | 'table' | 'practice' | 'drills' | 'mivo';
type Screen = 'cover' | 'intro' | 'done' | Phase;
type Celebration = { before: BuddyStage; after: BuddyStage };

function buddyStage(stars: number): BuddyStage {
  if (stars >= 3) return 3;
  if (stars >= 2) return 2;
  return stars >= 1 ? 1 : 0;
}

const shuffle = <T,>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** The phases of each part for this episode (steps without content are left out). */
function partPhases(e: PathEpisode): Phase[][] {
  const glossed = e.words.some((w) => gloss(w.native));
  const pickable = e.words.some((w) => wordImage(w.en)) || glossed;
  const words: Phase[] = [...(pickable ? (['pick'] as Phase[]) : []), ...(glossed ? (['match', 'listen'] as Phase[]) : []), 'type', 'save'];
  const grammar: Phase[] = ['tip', ...(e.table ? (['table'] as Phase[]) : []), 'practice'];
  return [words, grammar, ['drills', 'mivo']];
}

const PART_NAMES = () => [t("Kelimeler"), t("Dil bilgisi"), t("Pratik")];
/** Rough minutes of each part, from the episode's total. */
const partMinutes = (e: PathEpisode) => [2, 2, Math.max(2, e.minutes - 4)];
/** The warm floor the lesson sits on (the same family as the home's cream ground). */
/** Lesson floor: a clean white with a hint of lilac (indigo is the lesson colour; gold is kept for rewards). */
const FLOOR = LT.floor;

export function PathLessonScreen({ navigation, route }: PathLessonScreenProps) {
  const found = findStep(route.params.stepId);
  const { finishTransition } = useMivoTransition();
  useEffect(() => {
    finishTransition();
  }, [finishTransition]);

  if (!found || found.step.kind !== 'reading') {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.note}>{t("Bu ders bulunamadı.")}</Text>
      </SafeAreaView>
    );
  }
  return <Lesson key={found.step.id} stepId={found.step.id} episode={found.step.episode} art={stepArt(found)} onExit={() => navigation.goBack()} />;
}

function Lesson({ stepId, episode, art, onExit }: { stepId: string; episode: PathEpisode; art?: number; onExit: () => void }) {
  const insets = useSafeAreaInsets();
  const phases = useMemo(() => partPhases(episode), [episode]);
  const [screen, setScreen] = useState<Screen>('cover');
  const [part, setPart] = useState(0); // 0-based part being played
  const [partsDone, setPartsDone] = useState(0);
  const [sub, setSub] = useState(0);
  const score = useRef({ right: 0, total: 0 });
  const scrollRef = useRef<ScrollView>(null);
  const [muted, setMuted] = useSfxMuted();

  useEffect(() => {
    preloadSfx();
    trackEvent('lesson_started', { step_id: stepId, level: stepId.split('-')[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadPathProgress().then((p) => setPartsDone((done) => Math.max(done, buddyStage(starsOf(p, stepId)))));
  }, [stepId]);

  useEffect(() => {
    setSub(0);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [screen]);

  // Right answers on the first try in a row: a small flame counter in the strip from 3, a shine at 5, 8, every 5.
  const [run, setRun] = useState(0);
  const [shineKey, setShineKey] = useState(0);
  const [combo, setCombo] = useState<{ n: number; key: number } | null>(null);
  const tally = (firstTry: boolean) => {
    score.current.total += 1;
    if (firstTry) score.current.right += 1;
    const n = firstTry ? run + 1 : 0;
    setRun(n);
    if (n === 3 || n === 5 || n === 8 || (n > 8 && n % 5 === 0)) setCombo({ n, key: Date.now() });
    if (n === 5 || n === 8 || (n > 8 && n % 5 === 0)) {
      setShineKey(Date.now());
      setTimeout(() => playSfx('combo'), 450);
    }
  };
  /** For steps whose answers are counted at the moment they are given: Mivo's face reacts too. */
  const tallyReact = (firstTry: boolean) => {
    mivoReact(firstTry);
    tally(firstTry);
  };
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const finishingPart = useRef(false);
  const partCard = celebration && part < 2 ? part + 1 : null;
  const report = (i: number, n: number) => setSub(n ? i / n : 0);
  /** The answer panel now rises over the bottom of the screen (SheetHost), so the page itself never scrolls away. */
  const toEnd = () => {};
  const sheetApi = useRef<SheetApi>({ set: () => {} });
  const sheetCtx = useMemo<SheetApi>(() => ({ set: (node) => sheetApi.current.set(node) }), []);

  const startPart = (p: number) => {
    setCelebration(null);
    finishingPart.current = false;
    setPart(p);
    setScreen('intro');
  };
  const next = () => {
    const list = phases[part];
    const i = list.indexOf(screen as Phase);
    if (i >= 0 && i + 1 < list.length) setScreen(list[i + 1]);
    else if (!finishingPart.current) {
      finishingPart.current = true;
      void recordPart(stepId, part + 1).then(({ before, after }) => {
        const result = {
          before: buddyStage(Math.max(partsDone, before)),
          after: buddyStage(Math.max(partsDone, after)),
        };
        setPartsDone((done) => Math.max(done, result.after));
        setCelebration(result);
        if (result.after > result.before) haptics.success();
        if (part === 2) setScreen('done');
      });
    }
  };

  const inPart = phases[part].indexOf(screen as Phase);
  const barValue = inPart >= 0 ? (inPart + sub) / phases[part].length : 0;
  const inLesson = screen !== 'cover' && screen !== 'done';

  if (partCard && celebration) {
    return (
      <PartCard
        celebration={celebration}
        part={partCard}
        nextMinutes={partMinutes(episode)[partCard]}
        onNext={() => startPart(partCard)}
        onLater={onExit}
      />
    );
  }

  return (
    <SheetCtx.Provider value={sheetCtx}>
    <PartCtx.Provider value={part}>
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* One header for the whole lesson: leave on the left, the part strip in the middle, sound on the right. */}
      {screen === 'done' ? null : (
        <View style={styles.header}>
          <ExitButton inline onExit={onExit} confirm={inPart >= 0 || screen === 'intro'} />
          {inLesson ? (
            <>
              <PartTrack part={part} value={barValue} partsDone={partsDone} run={run} shineKey={shineKey} />
              <Pressable
                onPress={() => setMuted(!muted)}
                hitSlop={8}
                style={styles.muteBtn}
                accessibilityRole="button"
                accessibilityLabel={muted ? t("Sesleri aç") : t("Sesleri kapat")}
              >
                <Ionicons name={muted ? 'volume-mute-outline' : 'volume-medium-outline'} size={22} color={muted ? LT.muted : LT.ink} />
              </Pressable>
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
        </View>
      )}

      <KeyboardScroll
        ref={scrollRef}
        bottomOffset={110}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 16) + (screen === 'done' ? 0 : 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <PageIn key={screen} style={styles.page}>
          {screen === 'cover' ? (
            <CoverStep episode={episode} art={art} partsDone={partsDone} onStart={startPart} />
          ) : screen === 'intro' ? (
            <PartIntro part={part} minutes={partMinutes(episode)[part]} onGo={() => setScreen(phases[part][0])} />
          ) : screen === 'pick' ? (
            <PickStep words={episode.words} tally={tally} report={report} onAnswered={toEnd} onDone={next} />
          ) : screen === 'listen' ? (
            <>
              <FadeIn>
                <StepHead tag={t("Dinle")} title={t("Dinle ve eşleştir")} sub={t("Sese dokun, dinle ve anlamını bul.")} />
              </FadeIn>
              <WordMatch
                audio
                words={episode.words}
                onDone={(mistakes) => {
                  tally(mistakes === 0);
                  next();
                }}
              />
            </>
          ) : screen === 'match' ? (
            <>
              <FadeIn>
                <StepHead tag={t("Eşleştir")} title={t("Çiftleri bul")} />
              </FadeIn>
              <WordMatch
                words={episode.words}
                onDone={(mistakes) => {
                  tally(mistakes === 0);
                  next();
                }}
              />
            </>
          ) : screen === 'type' ? (
            <TypeStep words={episode.words} tally={tally} report={report} onDone={next} />
          ) : screen === 'save' ? (
            <SaveStep episode={episode} level={stepId.split('-')[0].toUpperCase()} onDone={next} />
          ) : screen === 'tip' ? (
            <TipStep episode={episode} onNext={next} />
          ) : screen === 'table' && episode.table ? (
            <TableStep table={episode.table} tally={tallyReact} onAnswered={toEnd} onDone={next} />
          ) : screen === 'practice' ? (
            <PracticeStep episode={episode} tally={tallyReact} report={report} onAnswered={toEnd} onNext={next} />
          ) : screen === 'drills' ? (
            <DrillsStep episode={episode} art={art} tally={tallyReact} report={report} onAnswered={toEnd} onDone={next} />
          ) : screen === 'mivo' ? (
            <MivoSayStep sentence={mivoSentence(episode)} report={report} onNext={next} />
          ) : screen === 'done' && celebration ? (
            <DoneStep stepId={stepId} episode={episode} celebration={celebration} right={score.current.right} total={score.current.total} onExit={onExit} />
          ) : null}
        </PageIn>
      </KeyboardScroll>
      <SheetHost api={sheetApi} bottomInset={insets.bottom} />
      {inLesson ? <RewardLayer /> : null}
      <ComboToast combo={combo} />
    </SafeAreaView>
    </PartCtx.Provider>
    </SheetCtx.Provider>
  );
}

/* ---------------- Shared pieces ---------------- */

/** The progress bar of the part being played; it slides to its new value. */
export function Bar({ value }: { value: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0.04, Math.min(1, value)), duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, v]);
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, { width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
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
    <View style={styles.stepHead}>
      {art ? <Image source={art} style={styles.headArt} resizeMode="cover" /> : null}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.stepKicker}>{kicker}</Text>
        <Text style={styles.stepTitle}>{title}</Text>
        {sub ? <Text style={styles.stepSub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Pictures of the lesson words in a sentence, as a hint (no labels, so they never give the spelling away). */
function PicStrip({ words, label }: { words: PathWord[]; label?: string }) {
  const pics = words.filter((w) => wordImage(w.en));
  if (pics.length === 0) return null;
  return (
    <View style={styles.picStrip}>
      {label ? <Text style={styles.picStripLabel}>{label}</Text> : null}
      <View style={styles.picStripRow}>
        {pics.map((w, i) => (
          <PopIn key={w.en} delay={120 + i * 90} style={[styles.picStripItem, shadow.card]}>
            <Image source={wordImage(w.en)} style={styles.picStripImg} resizeMode="cover" />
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
        styles.next,
        tone === 'ok' && styles.nextOk,
        tone === 'bad' && styles.nextBad,
        disabled && styles.nextOff,
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
      accessibilityRole="button"
    >
      <Text style={styles.nextText}>{label}</Text>
    </Pressable>
  );
}

/** One answer button: it springs when it is the right one and shakes when it was a wrong pick. */
/** One answer button, built like a key: it springs when it is the right one and shakes when it was a wrong pick. */
function Choice({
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
    <FadeIn delay={80 + index * 60} style={grid ? styles.gridCell : undefined}>
      <Animated.View style={shake.style}>
        <Animated.View style={pop.style}>
          <Pressable
            onPress={onPress}
            style={({ pressed }) => [
              pill ? styles.pill : grid ? styles.keyTile : styles.option,
              state === 'ok' && styles.optionOk,
              state === 'bad' && styles.optionBad,
              state === 'dim' && styles.optionDim,
              pressed && !marked && { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
            ]}
            accessibilityRole="button"
          >
            <Text style={[pill || grid ? styles.pillText : styles.optionText, { color: ink }]}>{label}</Text>
            {marked && !pill && !grid ? <Ionicons name={state === 'ok' ? 'checkmark-circle' : 'close-circle'} size={22} color={ink} /> : null}
          </Pressable>
        </Animated.View>
      </Animated.View>
    </FadeIn>
  );
}

/** The panel that slides in after an answer: right / not quite, a line under it, and the way on. */
type SheetApi = { set: (node: React.ReactNode | null) => void };
/** Lets an answer panel deep inside a step rise over the bottom of the lesson screen instead of the scroll content. */
const SheetCtx = createContext<SheetApi | null>(null);
/** The part being played (0 words, 1 grammar, 2 practice): step heads name it above their title. */
const PartCtx = createContext(0);

/** Shows the current answer panel fixed at the bottom of the screen, above the home indicator. */
function SheetHost({ api, bottomInset }: { api: React.MutableRefObject<SheetApi>; bottomInset: number }) {
  const [node, setNode] = useState<React.ReactNode | null>(null);
  api.current.set = setNode;
  if (!node) return null;
  return (
    <View pointerEvents="box-none" style={styles.sheetHost}>
      {node}
    </View>
  );
}

/** Rises from below with a soft spring. */
function SheetIn({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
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
function Feedback(props: { ok: boolean; helped?: boolean; sub?: string; label: string; onNext: () => void }) {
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

function FeedbackPanel({ ok, helped, sub, label, onNext, floating }: { ok: boolean; helped?: boolean; sub?: string; label: string; onNext: () => void; floating: boolean }) {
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
    <Wrap style={[styles.feedback, floating && [styles.feedbackFloating, { paddingBottom: Math.max(insets.bottom, 16) + 14 }], tone === 'ok' ? styles.feedbackOk : tone === 'help' ? styles.feedbackHelp : styles.feedbackBad]}>
      <View style={styles.feedbackRow}>
        {tone === 'ok' ? (
          // A right answer: a white tick draws itself on the green disc
          <PopIn style={[styles.feedbackIcon, styles.feedbackIconOk]}>
            <LottieMoment source={lottieAnims.checkWhite} size={58} />
          </PopIn>
        ) : (
          <PopIn style={[styles.feedbackIcon, { backgroundColor: tone === 'help' ? '#F59E0B' : colors.error }]}>
            <Ionicons name={tone === 'help' ? 'bulb' : 'close'} size={22} color="#FFFFFF" />
          </PopIn>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.feedbackTitle, { color: tone === 'ok' ? '#14532D' : tone === 'help' ? '#B45309' : '#9F1239' }]}>{praise}</Text>
          {sub ? <Text style={styles.feedbackSub}>{sub}</Text> : null}
        </View>
      </View>
      <NextButton label={label} onPress={onNext} tone={tone === 'ok' ? 'ok' : tone === 'help' ? 'brand' : 'bad'} />
    </Wrap>
  );
}

/** "word = meaning", or just the word for English speakers. */
const wordLine = (w: PathWord) => (gloss(w.native) ? `${w.en} = ${gloss(w.native)}` : w.en);

/**
 * A short screen before each part: the three part badges (finished ones gold, this one big and glowing), the
 * part's name and one line about it. It moves on by itself; a tap moves on at once.
 */
function PartIntro({ part, minutes, onGo }: { part: number; minutes: number; onGo: () => void }) {
  const { height } = useWindowDimensions();
  const gone = useRef(false);
  const go = () => {
    if (gone.current) return;
    gone.current = true;
    onGo();
  };
  useEffect(() => {
    const id = setTimeout(go, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const titles = [t("Yeni kelimeler"), t("Yeni dil bilgisi"), t("Pratik zamanı")];
  const lines = [
    t("Resimlerle tanış, dinle, yaz."),
    t("Kuralı gör, kalıbı tamamla, cümle kur."),
    t("Hikâyeyi oku, dinle ve Mivo'yla konuş."),
  ];
  return (
    <Pressable onPress={go} style={[styles.intro, { minHeight: height * 0.62 }]} accessibilityRole="button">
      <PopIn onShow={() => playSfx('star')}>
        <Image source={partBadgeImages.gold[part]} style={styles.introBadge} resizeMode="contain" />
      </PopIn>
      <FadeIn delay={160} style={{ alignItems: 'center' }}>
        <Text style={styles.introKicker}>{t("Kısım {{n}}/3 · ~{{m}} dk", { n: part + 1, m: minutes })}</Text>
        <Text style={styles.introTitle}>{titles[part]}</Text>
        <Text style={styles.introLine}>{lines[part]}</Text>
      </FadeIn>
    </Pressable>
  );
}

/* ---------------- Cover ---------------- */

function CoverStep({ episode, art, partsDone, onStart }: { episode: PathEpisode; art?: number; partsDone: number; onStart: (part: number) => void }) {
  const { width, height } = useWindowDimensions();
  const heroH = Math.round(Math.min(height * 0.44, width * 1.02));
  // The home's round medallion opens into the full-width picture.
  const open = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(open, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [open]);
  const drift = useLoop(true, 12000, true);
  const nextPart = Math.min(partsDone, 2);
  const allDone = partsDone >= 3;
  const names = PART_NAMES();
  const minutes = partMinutes(episode);

  return (
    <>
      <View style={[styles.hero, { height: heroH }]}>
        <Animated.View
          style={[
            styles.heroClip,
            {
              borderRadius: open.interpolate({ inputRange: [0, 1], outputRange: [heroH / 2, 0] }),
              transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            },
          ]}
        >
          {art ? (
            <Animated.Image
              source={art}
              style={{ width, height: heroH, transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.08] }) }] }}
              resizeMode="cover"
            />
          ) : (
            <LinearGradient colors={LT.grad} style={[StyleSheet.absoluteFill, styles.coverFallback]}>
              <Image source={mivoHomeImages.lessonGuide} style={{ width: heroH * 0.7, height: heroH * 0.7 }} resizeMode="contain" />
            </LinearGradient>
          )}
        </Animated.View>
        {/* the picture melts into the floor */}
        <LinearGradient colors={['rgba(255,255,255,0)', FLOOR]} style={[styles.heroFade, { height: heroH * 0.32 }]} />
      </View>

      <FadeIn delay={260} style={styles.coverText}>
        <Text style={styles.coverKicker}>{t("Bölüm {{n}}", { n: episode.number })}</Text>
        <Text style={styles.coverTitle}>{loc(episode.title)}</Text>
        <Text style={styles.coverLine} numberOfLines={2}>
          {loc(episode.grammar)} · {t("~{{n}} dk", { n: episode.minutes })}
        </Text>
      </FadeIn>

      {/* the three parts as stops on a line */}
      <FadeIn delay={420}>
        <View style={styles.stops}>
          <View style={styles.stopsLine} />
          {[0, 1, 2].map((i) => {
            const done = i < partsDone;
            const now = !allDone && i === nextPart;
            return (
              <View key={i} style={styles.stop}>
                <View style={[styles.stopBadge, now && styles.stopBadgeNow]}>
                  <Image source={done ? partBadgeImages.gold[i] : partBadgeImages.grey[i]} style={styles.stopImg} resizeMode="contain" />
                </View>
                <Text style={[styles.stopName, (done || now) && { color: LT.ink }]}>{names[i]}</Text>
                <Text style={styles.stopMin}>{done ? t("Tamam") : t("{{n}} dk", { n: minutes[i] })}</Text>
              </View>
            );
          })}
        </View>
      </FadeIn>

      <FadeIn delay={560}>
        <NextButton label={allDone ? t("Baştan başla") : partsDone > 0 ? t("Devam et") : t("Hadi başlayalım!")} onPress={() => onStart(allDone ? 0 : nextPart)} />
      </FadeIn>
    </>
  );
}

/* ---------------- ⭐1 Words ---------------- */

/** Meet the words one at a time: a big picture, the word read aloud, its meaning. Tap the picture to hear it again. */
export function LearnStep({ words, report, onDone }: { words: PathWord[]; report: (i: number, n: number) => void; onDone: () => void }) {
  const { say: pronounce } = usePathVoice();
  const { width, height } = useWindowDimensions();
  const [idx, setIdx] = useState(0);
  const w = words[idx];
  const img = wordImage(w.en);
  const size = Math.round(Math.min(width - spacing.md * 2, height * 0.36, 320));
  const last = idx + 1 >= words.length;

  useEffect(() => {
    report(idx, words.length);
    const id = setTimeout(() => pronounce(w.en).catch(() => {}), 120);
    warmTexts([words[idx + 1]?.en]);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  return (
    <>
      <FadeIn>
        <StepHead icon="sparkles" title={t("Yeni kelime")} sub={t("Resme bak, dinle ve içinden tekrar et.")} />
      </FadeIn>
      <WordCardDeck
        cardKey={idx}
        size={size}
        remaining={words.length - idx - 1}
        onPress={() => pronounce(w.en).catch(() => {})}
        accessibilityLabel={w.en}
        front={img ? <Image source={img} style={styles.deckImg} resizeMode="cover" /> : <Text style={styles.pickMeaning}>{w.en}</Text>}
      />
      <FadeIn key={`l${idx}`} from={10} delay={120} style={{ gap: 14 }}>
        <View style={styles.learnRow}>
          <Text style={styles.learnWord}>{w.en}</Text>
          <Pressable onPress={() => pronounce(w.en, { rate: 0.7 }).catch(() => {})} style={styles.learnPlay} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-high" size={22} color={LT.accent} />
          </Pressable>
        </View>
        {gloss(w.native) ? <Text style={styles.learnMeaning}>{gloss(w.native)}</Text> : null}
      </FadeIn>
      <View style={styles.learnDots}>
        {words.map((_, i) => (
          <View key={i} style={[styles.learnDot, i < idx && styles.learnDotDone, i === idx && styles.learnDotOn]} />
        ))}
      </View>
      <NextButton label={last ? t("Hadi bakalım, test zamanı!") : t("Sıradaki kelime")} onPress={() => (last ? onDone() : setIdx(idx + 1))} />
    </>
  );
}

/** The back of a word card after an answer: a small copy of the picture, the word, its meaning. */
function CardBack({ word }: { word: PathWord }) {
  const img = wordImage(word.en);
  return (
    <View style={styles.cardBack}>
      {img ? <Image source={img} style={styles.cardBackImg} resizeMode="cover" /> : null}
      <Text style={styles.cardBackWord} numberOfLines={2} adjustsFontSizeToFit>
        {word.en}
      </Text>
      {gloss(word.native) ? <Text style={styles.cardBackMeaning}>{gloss(word.native)}</Text> : null}
      <View style={styles.cardBackPlay}>
        <Ionicons name="volume-high" size={18} color={LT.accent} />
      </View>
    </View>
  );
}

/**
 * Look at the picture and pick its word out of two (the meaning is shown when a word has no picture).
 * Right: the card turns over, the word is read and the next card comes by itself. Not right: that choice is marked
 * and they pick again; only the first try counts for the score. No "Devam" panel, so the page never scrolls.
 */
export function PickStep({
  words,
  tally,
  report,
  onDone,
}: {
  words: PathWord[];
  tally: (ok: boolean) => void;
  report: (i: number, n: number) => void;
  /** Kept for callers; the step no longer opens a panel below, so there is nothing to scroll to. */
  onAnswered?: () => void;
  onDone: () => void;
}) {
  const { say: pronounce } = usePathVoice();
  const { width, height } = useWindowDimensions();
  const [idx, setIdx] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const w = words[idx];
  const img = wordImage(w.en);
  // The word is heard after the answer: load it now so it plays the moment they choose.
  useEffect(() => warmTexts([w.en]), [w.en]);
  const options = useMemo(() => {
    const others = shuffle(words.filter((o) => o.en !== w.en)).slice(0, 3);
    return shuffle([w.en, ...others.map((o) => o.en)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
  const size = Math.round(Math.min(width - spacing.md * 2, height * 0.36, 320));

  useEffect(() => {
    report(idx, words.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const next = () => {
    if (idx + 1 >= words.length) onDone();
    else {
      setIdx(idx + 1);
      setWrong([]);
      setSolved(false);
    }
  };

  const choose = (o: string) => {
    if (solved || wrong.includes(o)) return;
    const ok = o === w.en;
    if (wrong.length === 0) tally(ok);
    mivoReact(ok);
    if (!ok) {
      haptics.warning();
      playSfx('wrong');
      setWrong([...wrong, o]);
      return;
    }
    haptics.success();
    playSfx('correct');
    setSolved(true);
    // The word is heard after the answer, so the sound never gives it away; then on to the next card.
    timers.current.push(setTimeout(() => pronounce(w.en).catch(() => {}), 250));
    timers.current.push(setTimeout(next, 1500));
  };

  return (
    <>
      <FadeIn>
        <StepHead tag={`${idx + 1}/${words.length}`} title={t("Bu ne?")} />
      </FadeIn>
      <WordCardDeck
        cardKey={idx}
        size={size}
        remaining={words.length - idx - 1}
        flipped={solved}
        tone={!solved ? 'none' : wrong.length === 0 ? 'ok' : 'bad'}
        onPress={solved ? () => pronounce(w.en).catch(() => {}) : undefined}
        accessibilityLabel={solved ? w.en : undefined}
        front={
          img ? (
            <Image source={img} style={styles.deckImg} resizeMode="cover" />
          ) : (
            <Text style={styles.pickMeaning}>{gloss(w.native)}</Text>
          )
        }
        back={<CardBack word={w} />}
      />
      <View style={styles.optionsGrid}>
        {options.map((o, i) => (
          <Choice
            key={`${idx}-${o}`}
            grid
            label={o}
            index={i}
            state={wrong.includes(o) ? 'bad' : solved ? (o === w.en ? 'ok' : 'dim') : 'idle'}
            onPress={() => choose(o)}
          />
        ))}
      </View>
    </>
  );
}

/** The word's letters, each once, in a stable shuffled order (the same word always lays out the same way). */
function letterTiles(word: string): string[] {
  const letters = [...new Set(word.toLowerCase().split('').filter((c) => /[a-z]/.test(c)))];
  let seed = 0;
  for (const c of word) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = letters.length - 1; i > 0; i -= 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const k = seed % (i + 1);
    [letters[i], letters[k]] = [letters[k], letters[i]];
  }
  // Never start already in order (a short word could shuffle back into itself).
  if (letters.length > 1 && letters.join('') === [...new Set(word.toLowerCase().split('').filter((c) => /[a-z]/.test(c)))].join('')) letters.reverse();
  return letters;
}

/** One letter tile: big, well apart; a wrong tap shakes only this tile. */
function LetterTile({ letter, size, onPress }: { letter: string; size: number; onPress: (l: string) => boolean }) {
  const shake = useShake();
  const pop = usePop(1.12);
  return (
    // Two layers: both animations move `transform`, which would overwrite each other on one view.
    <Animated.View style={shake.style}>
      <Animated.View style={pop.style}>
      <Pressable
        onPress={() => {
          if (onPress(letter)) pop.pop();
          else shake.shake();
        }}
        hitSlop={4}
        style={({ pressed }) => [styles.tile, { width: size, height: size + 6 }, pressed && { transform: [{ translateY: 3 }], borderBottomWidth: 2 }]}
        accessibilityRole="button"
        accessibilityLabel={letter}
      >
        <Text style={[styles.tileText, { fontSize: Math.round(size * 0.48) }]}>{letter}</Text>
      </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * One letter box of the word being typed. The letter pops in when it lands; the box that waits for the next letter
 * flashes red on a wrong tap (`errTick` changes); when the word is done the letters hop one after another and turn
 * green.
 */
function Slot({ letter, now, filled, solved, order, errTick }: { letter: string; now: boolean; filled: boolean; solved: boolean; order: number; errTick: number }) {
  const pop = useRef(new Animated.Value(filled ? 1 : 0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const red = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!filled) {
      pop.setValue(0);
      return;
    }
    pop.setValue(0.3);
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled]);
  useEffect(() => {
    if (!solved) return;
    Animated.sequence([
      Animated.delay(order * 55),
      Animated.timing(hop, { toValue: -10, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 5, tension: 200, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);
  useEffect(() => {
    if (!errTick || !now) return;
    red.setValue(1);
    Animated.timing(red, { toValue: 0, duration: 450, delay: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errTick]);
  const flash = {
    backgroundColor: red.interpolate({ inputRange: [0, 1], outputRange: [now ? '#FFF7F3' : filled ? '#FFFFFF' : LT.surfaceAlt, LT.badTint] }),
    borderColor: red.interpolate({ inputRange: [0, 1], outputRange: [now || filled ? LT.ink : LT.surfaceAlt, LT.bad] }),
  };
  return (
    <Animated.View style={{ transform: [{ translateY: hop }] }}>
      <Animated.View style={[styles.slot, now && !solved && styles.slotNow, filled && styles.slotFilled, !solved && flash, solved && styles.slotSolved]}>
        <Animated.Text style={[styles.slotText, solved && { color: '#15803D' }, { transform: [{ scale: pop }] }]}>{filled ? letter : ''}</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Type the word with big tiles of its own letters (each letter once, shuffled). A wrong tap shakes the tile and
 * flashes the waiting box; "Yardım" fills the next letter. One slip still counts as right (fingers miss); hints or
 * several slips count as "with help". When the word is done the letters hop green, the word is read and the next
 * word comes by itself (no "Devam", so the page never scrolls).
 */
function TypeStep({ words, tally, report, onDone }: { words: PathWord[]; tally: (ok: boolean) => void; report: (i: number, n: number) => void; onDone: () => void }) {
  const { say: pronounce } = usePathVoice();
  const { width } = useWindowDimensions();
  const items = words.slice(0, 5);
  const [idx, setIdx] = useState(0);
  const [pos, setPos] = useState(0);
  const [errTick, setErrTick] = useState(0);
  const slips = useRef(0);
  const hints = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const w = items[idx];
  useEffect(() => warmTexts([w.en]), [w.en]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const target = w.en.toLowerCase();
  // Letters to type; spaces, apostrophes and hyphens fill themselves.
  const isLetter = (c: string) => /[a-z]/.test(c);
  const skipFixed = (p: number) => {
    let q = p;
    while (q < target.length && !isLetter(target[q])) q += 1;
    return q;
  };
  const at = skipFixed(pos);
  const solved = at >= target.length;
  const tiles = useMemo(() => letterTiles(w.en), [w.en]);
  // Up to 5 tiles a row, as big as the screen allows (never under 52 pt, so neighbours are hard to hit by mistake).
  const perRow = Math.min(5, Math.max(4, Math.ceil(tiles.length / 2)));
  const tileSize = Math.max(52, Math.min(68, Math.floor((width - 32 - (perRow - 1) * 12) / perRow)));
  const clean = slips.current <= 1 && hints.current === 0;

  useEffect(() => {
    report(idx, items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const next = () => {
    if (idx + 1 >= items.length) onDone();
    else {
      // Reset in the same render as the word change, so the new word never looks solved for a frame.
      slips.current = 0;
      hints.current = 0;
      setPos(0);
      setErrTick(0);
      setIdx(idx + 1);
    }
  };

  useEffect(() => {
    if (!solved) return;
    tally(clean);
    mivoReact(true);
    haptics.success();
    playSfx('correct');
    timers.current.push(setTimeout(() => pronounce(w.en).catch(() => {}), 300));
    timers.current.push(setTimeout(next, 1700));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);

  /** True when the letter was the next one. */
  const press = (k: string) => {
    if (solved) return true;
    if (k === target[at]) {
      playSfx('tap');
      haptics.selection();
      setPos(skipFixed(at + 1));
      return true;
    }
    slips.current += 1;
    haptics.light();
    setErrTick((n) => n + 1);
    return false;
  };
  const help = () => {
    if (solved) return;
    hints.current += 1;
    setPos(skipFixed(at + 1));
  };

  const meaning = gloss(w.native);
  const img = wordImage(w.en);
  let order = 0;

  return (
    <>
      <FadeIn>
        <StepHead tag={t("Yaz")} title={t("Kelimeyi yaz")} />
      </FadeIn>
      <FadeIn key={`t${idx}`} delay={40} from={16} style={styles.typePrompt}>
        {img ? (
          <View style={styles.typeCard}>
            <Image source={img} style={styles.deckImg} resizeMode="cover" />
          </View>
        ) : null}
        <View style={styles.typeMeaningRow}>
          <Text style={styles.typeMeaning}>{meaning || w.en}</Text>
          <Pressable onPress={() => pronounce(w.en).catch(() => {})} hitSlop={8} style={styles.typePlay} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-medium" size={18} color={LT.ink} />
          </Pressable>
        </View>
      </FadeIn>

      <View style={styles.slots}>
        {target.split('').map((c, i) =>
          isLetter(c) ? (
            <Slot key={`${idx}-${i}`} letter={w.en[i]} now={i === at} filled={i < at} solved={solved} order={order++} errTick={i === at ? errTick : 0} />
          ) : (
            <View key={`${idx}-${i}`} style={styles.slotGap}>
              <Text style={styles.slotText}>{c.trim()}</Text>
            </View>
          )
        )}
      </View>

      {/* Stays in place (faded) once the word is done, so nothing below jumps. */}
      <View style={{ opacity: solved ? 0.3 : 1 }} pointerEvents={solved ? 'none' : 'auto'}>
        <View style={styles.tiles}>
          {tiles.map((k) => (
            <LetterTile key={`${idx}-${k}`} letter={k} size={tileSize} onPress={press} />
          ))}
        </View>
        <Pressable onPress={help} style={[styles.helpBtn, solved && { opacity: 0 }]} accessibilityRole="button">
          <Ionicons name="bulb-outline" size={16} color={LT.ink} />
          <Text style={styles.helpText}>{t("Yardım")}</Text>
        </Pressable>
      </View>
    </>
  );
}

/** One word of the save list: tick to keep it, a speaker to hear it. Flies down into the list when saved. */
function SaveRow({
  word,
  have,
  on,
  flying,
  order,
  index,
  onToggle,
  onHear,
}: {
  word: PathWord;
  have: boolean;
  on: boolean;
  flying: boolean;
  order: number;
  index: number;
  onToggle: () => void;
  onHear: () => void;
}) {
  const tick = useRef(new Animated.Value(1)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    tick.setValue(0.6);
    Animated.spring(tick, { toValue: 1, friction: 4, tension: 220, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => {
    if (!flying) return;
    Animated.timing(fly, { toValue: 1, duration: 420, delay: order * 80, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying]);
  const img = wordImage(word.en);
  return (
    <FadeIn delay={60 + index * 60}>
      <Animated.View
        style={{
          opacity: fly.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.6, 0] }),
          transform: [
            { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, 70] }) },
            { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) },
          ],
        }}
      >
        <Pressable
          disabled={have || flying}
          onPress={onToggle}
          style={[styles.saveRow, on && styles.saveRowOn]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on }}
        >
          {img ? <Image source={img} style={styles.saveImg} resizeMode="cover" /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.saveEn}>{word.en}</Text>
            {gloss(word.native) ? <Text style={styles.saveNative}>{gloss(word.native)}</Text> : null}
          </View>
          <Pressable onPress={onHear} hitSlop={8} style={styles.saveHear} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-medium" size={18} color={LT.ink} />
          </Pressable>
          {have ? (
            <Text style={styles.saveHave}>{t("Listende var")}</Text>
          ) : (
            <Animated.View style={[styles.check, on && styles.checkOn, { transform: [{ scale: tick }] }]}>
              <Ionicons name={on ? 'checkmark' : 'add'} size={18} color={on ? '#FFFFFF' : LT.ink} />
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
    </FadeIn>
  );
}

/**
 * Offer the episode's words for the review deck: all ticked, untick what you know. Saving sends the ticked words
 * flying down into the list and shows how many were added, then the lesson goes on by itself.
 */
function SaveStep({ episode, level, onDone }: { episode: PathEpisode; level: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const { say: pronounce } = usePathVoice();
  const { data: cards } = useQuery({ queryKey: ['vocab-cards', 'all'], queryFn: () => api.get<VocabCardOut[]>('/vocab-cards?all=true') });
  const owned = useMemo(() => new Set((cards ?? []).map((c) => c.term.trim().toLowerCase())), [cards]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const chosen = episode.words.filter((w) => !owned.has(w.en.toLowerCase()) && !off.has(w.en));

  const save = async () => {
    if (chosen.length === 0) return onDone();
    setSaving(true);
    setError(null);
    try {
      await Promise.all(
        chosen.map((w) =>
          api.post('/vocab-cards', {
            term: w.en,
            translation: gloss(w.native) || null,
            example_sentence: episode.sentences.find((s) => s.en.toLowerCase().includes(w.en.toLowerCase()))?.en,
            source_label: t("Hikâye · Bölüm {{n}}", { n: episode.number }),
            cefr_level: level,
          })
        )
      );
      queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      trackEvent('words_saved', { count: chosen.length, level });
      haptics.success();
      playSfx('match');
      setSaved(chosen.length);
      timer.current = setTimeout(onDone, 900 + chosen.length * 80);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Kelimeler eklenirken hata oluştu."));
      setSaving(false);
    }
  };

  const flying = saved > 0;
  let order = 0;

  return (
    <>
      <FadeIn>
        <StepHead tag={t("Son")} title={t("Zor gelenleri tekrar listene ekle")} sub={t("Bildiklerinin işaretini kaldır.")} />
      </FadeIn>
      <View style={styles.saveList}>
        {episode.words.map((w, i) => {
          const have = owned.has(w.en.toLowerCase());
          const on = !have && !off.has(w.en);
          return (
            <SaveRow
              key={w.en}
              word={w}
              have={have}
              on={on}
              flying={flying && on}
              order={on ? order++ : 0}
              index={i}
              onToggle={() => setOff((s) => (s.has(w.en) ? new Set([...s].filter((x) => x !== w.en)) : new Set(s).add(w.en)))}
              onHear={() => pronounce(w.en).catch(() => {})}
            />
          );
        })}
      </View>
      <FadeIn delay={100 + episode.words.length * 60}>
        <View style={styles.saveWhy}>
          <Ionicons name="time-outline" size={16} color={LT.muted} />
          <Text style={styles.saveWhyText}>{t("Tekrar listendeki kelimeleri, unutmaya başlamadan önce Kelimeler sekmesinde karşına çıkarırız.")}</Text>
        </View>
      </FadeIn>
      {error ? <Text style={[styles.note, { color: colors.error }]}>{error}</Text> : null}
      {flying ? (
        <PopIn style={styles.savedBadge}>
          <Ionicons name="bookmark" size={18} color="#FFFFFF" />
          <Text style={styles.savedBadgeText}>{t("+{{n}} kelime tekrar listende", { n: saved })}</Text>
        </PopIn>
      ) : (
        <>
          <FadeIn delay={120 + episode.words.length * 60}>
            <NextButton
              label={chosen.length ? t("{{n}} kelime ekle", { n: chosen.length }) : t("Devam")}
              onPress={save}
              disabled={saving}
            />
          </FadeIn>
          {chosen.length ? (
            <Pressable onPress={onDone} hitSlop={8} accessibilityRole="button">
              <Text style={styles.skip}>{t("Şimdi değil")}</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </>
  );
}

/* ---------------- ⭐2 Grammar ---------------- */

/**
 * The grammar tip as one calm card: the episode's sentence with the structure marked in peach, the rule in two lines,
 * the examples as two speakers' bubbles (peach / lavender, tap to hear) and the usual mistake as a one-line warning.
 */
function TipStep({ episode, onNext }: { episode: PathEpisode; onNext: () => void }) {
  const { say: pronounce } = usePathVoice();
  const tip = episode.tip;
  const plain = tip.highlight.replace(/\*\*/g, '');
  useEffect(() => warmTexts([plain, ...tip.examples.map((e) => e.en)]), [plain, tip]);
  return (
    <>
      <FadeIn>
        <StepHead tag={t("İpucu")} title={loc(tip.title)} />
      </FadeIn>
      <FadeIn delay={80} style={styles.tipHero}>
        <BoldText text={tip.highlight} style={styles.tipHighlight} boldStyle={styles.tipMark} />
        <Pressable onPress={() => pronounce(plain).catch(() => {})} hitSlop={6} style={styles.tipPlay} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
          <Ionicons name="volume-medium" size={18} color={LT.ink} />
        </Pressable>
      </FadeIn>
      <FadeIn delay={160}>
        <BoldText text={loc(tip.rule)} style={styles.tipRule} boldStyle={styles.tipRuleBold} />
      </FadeIn>
      <View style={{ gap: 10 }}>
        {tip.examples.map((ex, i) => {
          const right = i % 2 === 1;
          return (
            <FadeIn key={ex.en} delay={240 + i * 90} style={{ alignItems: right ? 'flex-end' : 'flex-start' }}>
              <Pressable
                onPress={() => pronounce(ex.en).catch(() => {})}
                style={({ pressed }) => [styles.exBubble, right ? styles.exBubbleR : styles.exBubbleL, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
              >
                <View style={{ flexShrink: 1, gap: 2 }}>
                  <Text style={[styles.exEn, { color: right ? LT.lavInk : LT.peachInk }]}>{ex.en}</Text>
                  {gloss(ex.native) ? <Text style={styles.exNative}>{gloss(ex.native)}</Text> : null}
                </View>
                <Ionicons name="volume-medium" size={17} color={right ? LT.lavInk : LT.peachInk} />
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
      {tip.mistake ? (
        <FadeIn delay={300 + tip.examples.length * 90} style={styles.warn}>
          <Ionicons name="warning-outline" size={20} color="#C2410C" />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.warnLine}>
              <Text style={styles.warnWrong}>{tip.mistake.wrong}</Text>
              {'  →  '}
              <Text style={styles.warnRight}>{tip.mistake.right}</Text>
            </Text>
            <BoldText text={loc(tip.mistake.why)} style={styles.warnWhy} />
          </View>
        </FadeIn>
      ) : null}
      <FadeIn delay={380 + tip.examples.length * 90}>
        <NextButton label={t("Anladım")} onPress={onNext} />
      </FadeIn>
    </>
  );
}

/** The pattern machine's row height. */
const ROW_H = 60;
/** The grammar colour code: one colour per form in the gap column (am · are · …), the row's subject follows it. */
const CODE = [
  { bg: LT.accentLine, ink: LT.peachInk },
  { bg: LT.lavLine, ink: LT.lavInk },
  { bg: '#CFF2E1', ink: '#1F7A52' },
  { bg: '#D6E9FF', ink: '#1F5FA8' },
];

/** The pattern table: example rows column by column, then a row with a gap to fill. */
/**
 * The pattern machine: the table's columns turn like a slot machine, each example row stopping on the white band in
 * the middle (one colour per form, so "I → am, You → are" is seen before it is read). It stops on the row with the gap;
 * then the answers open and the right one drops into the gap. "Tekrar izle" plays it again.
 */
function TableStep({ table, tally, onAnswered, onDone }: { table: PathTable; tally: (ok: boolean) => void; onAnswered: () => void; onDone: () => void }) {
  const { say: pronounce } = usePathVoice();
  const rows = useMemo(() => [...table.rows, table.ask.cells], [table]);
  const col = table.ask.col;
  const n = table.ask.cells.length;
  const answer = table.ask.cells[col];
  const forms = useMemo(() => [...new Set([...table.rows.map((r) => r[col]), answer])], [table, col, answer]);
  const codeOf = (v: string) => CODE[Math.max(0, forms.indexOf(v)) % CODE.length];
  const options = useMemo(() => shuffle(table.ask.options), [table]);
  const flexes = n === 3 ? [1, 1.1, 1.4] : Array.from({ length: n }, () => 1);
  const [step, setStep] = useState(0);
  const [asking, setAsking] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const reel = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pop = usePop(1.15);
  const shake = useShake();
  const ok = picked === answer;

  const spin = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAsking(false);
    setStep(0);
    reel.setValue(0);
    rows.forEach((_, i) => {
      if (i === 0) return;
      timers.current.push(
        setTimeout(() => {
          setStep(i);
          playSfx('tap');
          Animated.timing(reel, { toValue: i, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
        }, 450 + i * 850)
      );
    });
    timers.current.push(setTimeout(() => setAsking(true), 450 + (rows.length - 1) * 850 + 500));
  };
  useEffect(() => {
    warmTexts([table.ask.cells.join(' ')]);
    spin();
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table]);

  const choose = (o: string) => {
    if (!asking || picked) return;
    setPicked(o);
    const right = o === answer;
    tally(right);
    if (right) {
      haptics.success();
      pop.pop();
    } else {
      haptics.warning();
      shake.shake();
    }
    pronounce(table.ask.cells.join(' ')).catch(() => {});
    onAnswered();
  };

  return (
    <>
      <FadeIn>
        <StepHead tag={t("Kalıp")} title={t("Kim kimle gider?")} sub={asking ? t("Sıra sende: boşluğu doldur.") : t("Önce izle: kalıp kendini gösteriyor.")} />
      </FadeIn>
      <FadeIn delay={60} style={styles.reelCard}>
        <View pointerEvents="none" style={styles.reelBand} />
        <View style={{ height: ROW_H * 3, overflow: 'hidden' }}>
          <Animated.View
            style={{ transform: [{ translateY: reel.interpolate({ inputRange: [0, rows.length], outputRange: [ROW_H, ROW_H - rows.length * ROW_H] }) }] }}
          >
            {rows.map((r, i) => {
              const isAsk = i === rows.length - 1;
              const code = codeOf(isAsk ? answer : r[col]);
              const d = Math.abs(i - step);
              return (
                <View key={i} style={[styles.reelRow, { opacity: d === 0 ? 1 : d === 1 ? 0.35 : 0.12 }]}>
                  {r.map((cell, c) => (
                    <View key={c} style={{ flex: flexes[c], alignItems: 'flex-start' }}>
                      {c === col ? (
                        isAsk ? (
                          <Animated.View style={picked ? (ok ? pop.style : shake.style) : null}>
                            {picked ? (
                              <View style={[styles.reelChip, ok ? { backgroundColor: LT.okTint, borderWidth: 2, borderColor: LT.ok } : { backgroundColor: LT.badTint, borderWidth: 2, borderColor: LT.bad }]}>
                                <Text style={[styles.reelChipText, { color: ok ? LT.okInk : LT.badInk }]}>{ok ? answer : picked}</Text>
                              </View>
                            ) : (
                              <View style={styles.reelGap} />
                            )}
                          </Animated.View>
                        ) : (
                          <View style={[styles.reelChip, { backgroundColor: code.bg }]}>
                            <Text style={[styles.reelChipText, { color: code.ink }]}>{cell}</Text>
                          </View>
                        )
                      ) : (
                        <Text style={[styles.reelCell, c === 0 && { color: code.ink, fontFamily: fonts.headingBold }]} numberOfLines={1} adjustsFontSizeToFit>
                          {cell}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              );
            })}
          </Animated.View>
        </View>
      </FadeIn>
      {gloss(table.ask.native) ? <Text style={[styles.tableNative, !asking && { opacity: 0 }]}>{gloss(table.ask.native)}</Text> : null}
      <View style={[styles.optionsGrid, !asking && { opacity: 0.45 }]} pointerEvents={asking ? 'auto' : 'none'}>
        {options.map((o, i) => (
          <Choice key={o} grid label={o} index={i} state={!picked ? 'idle' : o === answer ? 'ok' : o === picked ? 'bad' : 'dim'} onPress={() => choose(o)} />
        ))}
      </View>
      {!picked ? (
        <Pressable onPress={spin} hitSlop={8} style={styles.replayBtn} accessibilityRole="button">
          <Ionicons name="refresh" size={15} color={LT.ink} />
          <Text style={styles.replayText}>{t("Tekrar izle")}</Text>
        </Pressable>
      ) : null}
      {picked ? <Feedback ok={ok} sub={table.ask.cells.join(' ')} label={t("Devam")} onNext={onDone} /> : null}
    </>
  );
}

const BE_FORMS = new Set(['am', 'is', 'are', 'was', 'were', "isn't", "aren't", "wasn't", "weren't", 'not']);

/** The sentence's pattern as coloured chips: Özne + don't + fiil + … (the structure's own words in the middle). */
function Formula({ sentence, roles }: { sentence: string; roles: WordRole[] }) {
  const words = sentence.split(' ');
  const core = words.filter((_, i) => roles[i] === 'core').map((w) => w.toLowerCase().replace(/[,.!?]/g, ''));
  const main = words.find((_, i) => roles[i] === 'main') ?? '';
  const mainIsVerb = core.length === 0 || !core.every((w) => BE_FORMS.has(w)) || /ing$/.test(main);
  const parts: { role: WordRole; label: string }[] = [];
  roles.forEach((r) => {
    if (parts.some((p) => p.role === r)) return;
    const label =
      r === 'subject' ? t("Özne") : r === 'core' ? core.join(' ') : r === 'main' ? (mainIsVerb ? t("fiil") : t("sıfat / isim")) : '…';
    parts.push({ role: r, label });
  });
  return (
    <View style={styles.formula}>
      {parts.map((p, i) => (
        <View key={p.role} style={styles.formulaItem}>
          {i > 0 ? <Text style={styles.formulaPlus}>+</Text> : null}
          <PopIn delay={120 + i * 90}>
            <View
              style={[
                styles.formulaChip,
                p.role !== 'rest' ? { backgroundColor: ROLE_COLORS[p.role].bg } : styles.formulaChipRest,
              ]}
            >
              <Text style={[styles.formulaText, p.role === 'rest' && { color: LT.body }]}>{p.label}</Text>
            </View>
          </PopIn>
        </View>
      ))}
    </View>
  );
}

function PracticeStep({
  episode,
  tally,
  report,
  onAnswered,
  onNext,
}: {
  episode: PathEpisode;
  tally: (ok: boolean) => void;
  report: (i: number, n: number) => void;
  onAnswered: () => void;
  onNext: () => void;
}) {
  const items: PathPractice[] = episode.practice;
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  /** The answer chosen before "Kontrol et". */
  const [sel, setSel] = useState<number | null>(null);
  const [orderDone, setOrderDone] = useState(false);
  const wrongOnce = useRef(false);
  const item = items[idx];
  const last = idx + 1 >= items.length;
  const roles = useMemo(() => (item.kind === 'order' ? sentenceRoles(item.sentence) : null), [item]);

  useEffect(() => {
    report(idx, items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const next = () => {
    if (last) onNext();
    else {
      setIdx(idx + 1);
      setPicked(null);
      setSel(null);
      setOrderDone(false);
      wrongOnce.current = false;
    }
  };

  return (
    <>
      <FadeIn>
        <StepHead
          tag={t("Alıştırma {{n}}/{{total}}", { n: idx + 1, total: items.length })}
          title={item.kind === 'choose' ? t("Boşluğu doldur") : t("Cümle kur")}
        />
      </FadeIn>
      {item.kind === 'choose' ? (
        <>
          <FadeIn key={`p${idx}`} delay={40} style={styles.chooseHero}>
            <View style={styles.chooseLine}>
              {item.prompt.split('___')[0].split(' ').filter(Boolean).map((w, i) => (
                <Text key={`a${i}`} style={styles.chooseWord}>
                  {w}
                </Text>
              ))}
              <View
                style={[
                  styles.chooseSlot,
                  sel !== null && styles.chooseSlotOn,
                  picked !== null && (picked === item.answer ? styles.chooseSlotOk : styles.chooseSlotBad),
                ]}
              >
                <Text style={[styles.chooseWord, { fontSize: 26 }, picked !== null && { color: picked === item.answer ? LT.okInk : LT.badInk }]}>
                  {sel !== null ? item.options[sel] : ' '}
                </Text>
              </View>
              {item.prompt
                .split('___')
                .slice(1)
                .join('___')
                .split(' ')
                .filter(Boolean)
                .map((w, i) => (
                  <Text key={`b${i}`} style={styles.chooseWord}>
                    {w}
                  </Text>
                ))}
            </View>
            {gloss(item.native) ? <Text style={styles.qNative}>{gloss(item.native)}</Text> : null}
          </FadeIn>
          <View style={{ gap: 10 }}>
            {item.options.map((o, i) => {
              const on = sel === i;
              const state = picked === null ? null : i === item.answer ? 'ok' : i === picked ? 'bad' : 'dim';
              return (
                <FadeIn key={`${idx}-${o}`} delay={80 + i * 60}>
                  <Pressable
                    onPress={() => {
                      if (picked !== null) return;
                      haptics.selection();
                      setSel(i);
                    }}
                    style={[
                      styles.radioRow,
                      on && styles.radioRowOn,
                      state === 'ok' && styles.optionOk,
                      state === 'bad' && styles.optionBad,
                      state === 'dim' && styles.optionDim,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                  >
                    <View style={[styles.radio, on && styles.radioOn]} />
                    <Text style={[styles.radioText, state === 'ok' && { color: LT.okInk }, state === 'bad' && { color: LT.badInk }]}>{o}</Text>
                  </Pressable>
                </FadeIn>
              );
            })}
          </View>
          {picked === null ? (
            <NextButton
              label={t("Kontrol et")}
              disabled={sel === null}
              onPress={() => {
                if (sel === null) return;
                setPicked(sel);
                const ok = sel === item.answer;
                tally(ok);
                if (ok) haptics.success();
                else haptics.warning();
                onAnswered();
              }}
            />
          ) : (
            <Feedback
              key={`f${idx}`}
              ok={picked === item.answer}
              sub={picked === item.answer ? undefined : t("Doğru cevap: {{a}}", { a: item.options[item.answer] })}
              label={last ? t("Devam") : t("Sıradaki")}
              onNext={next}
            />
          )}
        </>
      ) : (
        <>
          <TapSentenceOrder
            sentence={item.sentence}
            translation={gloss(item.native) || item.sentence}
            resetKey={`${idx}`}
            onWrongAttempt={() => {
              wrongOnce.current = true;
            }}
            onSolved={(hints) => {
              tally(!wrongOnce.current && hints === 0);
              setOrderDone(true);
              onAnswered();
            }}
            onWordPress={() => {}}
            roles={roles}
          />
          {orderDone ? <Feedback key={`f${idx}`} ok sub={item.sentence} label={last ? t("Devam") : t("Sıradaki")} onNext={next} /> : null}
        </>
      )}
    </>
  );
}

/* ---------------- ⭐3 Practice ---------------- */

function DrillsStep({
  episode,
  art,
  tally,
  report,
  onAnswered,
  onDone,
}: {
  episode: PathEpisode;
  art?: number;
  tally: (ok: boolean) => void;
  report: (i: number, n: number) => void;
  onAnswered: () => void;
  onDone: () => void;
}) {
  const drills = useMemo(() => buildDrills(episode), [episode]);
  const [idx, setIdx] = useState(0);
  const d = drills[idx];

  useEffect(() => {
    report(idx, drills.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const next = () => {
    if (idx + 1 >= drills.length) onDone();
    else setIdx(idx + 1);
  };
  if (!d) return null;
  const common = { tally, onAnswered, onNext: next, art, words: episode.words };
  return d.kind === 'read' ? (
    <ReadItem key={`d${idx}`} {...common} lines={d.lines} question={d.question} />
  ) : d.kind === 'dictation' ? (
    <DictationItem key={`d${idx}`} {...common} sentence={d.sentence} hide={d.hide} />
  ) : d.kind === 'listenOrder' ? (
    <ListenOrderItem key={`d${idx}`} {...common} sentence={d.sentence} native={d.native} />
  ) : d.kind === 'translate' ? (
    <TranslateItem key={`d${idx}`} {...common} sentence={d.sentence} native={d.native} />
  ) : (
    <PairsItem key={`d${idx}`} {...common} pairs={d.pairs} />
  );
}

/** Every practice drill gets the episode picture and the lesson words (for picture hints). */
type ItemProps = { tally: (ok: boolean) => void; onAnswered: () => void; onNext: () => void; art?: number; words: PathWord[] };


/** Big play card for listening drills. It plays once by itself; tap again for a slower take. */
/**
 * The player of the listening drills: a black play button, a thin line that runs while the sentence plays, how many
 * times it was heard and a 0.75× switch. It plays once by itself.
 */
function AudioCard({ text }: { text: string }) {
  const { say: pronounce } = usePathVoice();
  const [plays, setPlays] = useState(1);
  const [slow, setSlow] = useState(false);
  const run = useRef(new Animated.Value(0)).current;
  const play = (isSlow: boolean) => {
    run.setValue(0);
    Animated.timing(run, { toValue: 1, duration: Math.max(1200, text.length * 65) * (isSlow ? 1.4 : 1), easing: Easing.linear, useNativeDriver: false }).start();
    pronounce(text, { rate: isSlow ? 0.65 : 0.9 }).catch(() => {});
  };
  useEffect(() => {
    play(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <FadeIn delay={40} style={styles.player}>
      <Pressable
        onPress={() => {
          setPlays((n) => n + 1);
          play(slow);
        }}
        style={({ pressed }) => [styles.playerBtn, pressed && { transform: [{ scale: 0.95 }] }]}
        accessibilityRole="button"
        accessibilityLabel={t("Dinle")}
      >
        <Ionicons name="play" size={24} color="#FFFFFF" style={{ marginLeft: 3 }} />
      </Pressable>
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={styles.playerTitle}>{t("Cümleyi dinle")}</Text>
        <View style={styles.playerTrack}>
          <Animated.View style={[styles.playerFill, { width: run.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        </View>
        <Text style={styles.playerSub}>{t("{{n}} kez dinledin", { n: plays })}</Text>
      </View>
      <Pressable
        onPress={() => setSlow(!slow)}
        style={[styles.slowBtn, slow && styles.slowBtnOn]}
        accessibilityRole="switch"
        accessibilityState={{ checked: slow }}
        accessibilityLabel={t("Yavaş")}
      >
        <Text style={[styles.slowText, slow && { color: '#FFFFFF' }]}>0.75×</Text>
      </Pressable>
    </FadeIn>
  );
}

/** A piece of Maya's story with a question about it. */
/**
 * A piece of Maya's story as a chat: the first speaker on the left in peach, the second on the right in lavender, a
 * narrator line in the middle. The line being read darkens; tap a line for its meaning. The question sits in a card
 * under it with its answers as pills.
 */
function ReadItem({ lines, question, art, words, tally, onAnswered, onNext }: ItemProps & { lines: PathSentence[]; question: PathQuestion }) {
  const { sayAll } = usePathVoice();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<number | null>(null);
  /** The line being read aloud: its speaker's face talks and the line is lit. */
  const [reading, setReading] = useState<number | null>(null);
  const lessonWords = useMemo(() => new Set(words.map((w) => w.en.toLowerCase())), [words]);
  const speakers = useMemo(() => [...new Set(lines.map((l) => l.speaker).filter((x): x is string => !!x))], [lines]);
  const readAll = () => sayAll(lines.map((l) => l.en), { onLine: setReading }).catch(() => {});
  // The piece is read aloud as soon as it appears; "Hepsini dinle" replays it.
  useEffect(() => {
    const id = setTimeout(readAll, 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = (i: number) => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set(s).add(i)));
  const marked = (en: string) =>
    en.split(/(\s+)/).map((part, k) =>
      lessonWords.has(bare(part)) ? (
        <Text key={k} style={styles.newWord}>
          {part}
        </Text>
      ) : (
        part
      )
    );
  return (
    <>
      <FadeIn>
        <StepHead
          tag={t("Oku")}
          title={t("Oku ve yanıtla")}
          art={art}
          right={
            <Pressable onPress={readAll} style={({ pressed }) => [styles.playAll, pressed && { opacity: 0.85 }]} accessibilityRole="button">
              <Ionicons name="play" size={13} color="#FFFFFF" />
              <Text style={styles.playAllText}>{t("Hepsini dinle")}</Text>
            </Pressable>
          }
        />
      </FadeIn>
      <FadeIn delay={60} style={{ gap: 6 }}>
        {lines.map((l, i) => {
          const native = open.has(i) ? gloss(l.native) : '';
          const now = reading === i;
          if (!l.speaker) {
            return (
              <Pressable key={i} onPress={() => toggle(i)} style={[styles.narr, now && styles.narrNow]} accessibilityRole="button">
                <Text style={styles.narrText}>{marked(l.en)}</Text>
                {native ? <Text style={styles.chatNative}>{native}</Text> : null}
              </Pressable>
            );
          }
          const si = speakers.indexOf(l.speaker);
          const right = si === 1;
          const tint = si === 0 ? [LT.accentTint, LT.accentLine] : si === 1 ? [LT.lavTint, LT.lavLine] : [LT.surfaceAlt, LT.line];
          const first = i === 0 || lines[i - 1].speaker !== l.speaker;
          return (
            <View key={i} style={{ alignItems: right ? 'flex-end' : 'flex-start', gap: 3 }}>
              {first ? <Text style={[styles.chatName, right ? { marginRight: 46 } : { marginLeft: 46 }]}>{l.speaker}</Text> : null}
              <View style={[styles.chatRow, right && { flexDirection: 'row-reverse' }]}>
                <View style={{ width: 38 }}>{first ? <SpeakerAvatar speaker={l.speaker} talking={now} /> : null}</View>
                <Pressable
                  onPress={() => toggle(i)}
                  style={[styles.chatBubble, right ? styles.chatR : styles.chatL, { backgroundColor: now ? tint[1] : tint[0] }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.chatText}>{marked(l.en)}</Text>
                  {native ? <Text style={styles.chatNative}>{native}</Text> : null}
                </Pressable>
              </View>
            </View>
          );
        })}
      </FadeIn>
      <FadeIn delay={140} style={styles.qSheet}>
        <View style={styles.qSheetHandle} />
        <View style={styles.qHead}>
          <Text style={[styles.qText, { flex: 1 }]}>{question.q}</Text>
          {gloss(question.native) ? <Text style={styles.qNative}>{gloss(question.native)}</Text> : null}
        </View>
        <View style={styles.pillRow}>
          {question.options.map((o, i) => (
            <Choice
              key={o}
              pill
              label={o}
              index={i + 2}
              state={picked === null ? 'idle' : i === question.answer ? 'ok' : i === picked ? 'bad' : 'dim'}
              onPress={() => {
                if (picked !== null) return;
                setPicked(i);
                const ok = i === question.answer;
                tally(ok);
                if (ok) haptics.success();
                else haptics.warning();
                onAnswered();
              }}
            />
          ))}
        </View>
      </FadeIn>
      {picked !== null ? (
        <Feedback
          ok={picked === question.answer}
          sub={picked === question.answer ? undefined : t("Doğru cevap: {{a}}", { a: question.options[question.answer] })}
          label={t("Devam")}
          onNext={onNext}
        />
      ) : null}
    </>
  );
}

/** Listen and type the missing word. */
function DictationItem({ sentence, hide, art, words: lessonWords, tally, onAnswered, onNext }: ItemProps & { sentence: string; hide: number }) {
  const words = sentence.split(' ');
  const target = words[hide];
  const hint = useMemo(() => lessonWordsIn(target, lessonWords), [target, lessonWords]);
  const [value, setValue] = useState('');
  const [ok, setOk] = useState<boolean | null>(null);
  const check = () => {
    const right = bare(value) === bare(target);
    setOk(right);
    tally(right);
    if (right) haptics.success();
    else haptics.warning();
    Keyboard.dismiss();
    onAnswered();
  };
  return (
    <>
      <FadeIn>
        <StepHead tag={t("Dinle ve yaz")} title={t("Duy ve tamamla")} />
      </FadeIn>
      <AudioCard text={sentence} />
      <PicStrip words={hint} label={t("İpucu")} />
      <FadeIn delay={100} style={styles.dictCard}>
        {words.map((w, i) =>
          i !== hide ? (
            <Text key={i} style={styles.dictWord}>
              {w}
            </Text>
          ) : ok === null ? (
            <View key={i} style={styles.dictBlank}>
              <TextInput
                value={value}
                onChangeText={setValue}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                onSubmitEditing={() => value.trim() && check()}
                style={[styles.dictInput, { width: Math.max(90, bare(target).length * 22) }]}
                placeholder="?"
                placeholderTextColor="#C8B4AB"
              />
              <View style={styles.dictDots}>
                {bare(target)
                  .split('')
                  .map((_, k) => (
                    <View key={k} style={[styles.dictDot, k < bare(value).length && { backgroundColor: LT.ink }]} />
                  ))}
              </View>
            </View>
          ) : (
            <Text key={i} style={[styles.dictWord, styles.dictAnswer, { color: ok ? LT.okInk : LT.badInk }]}>
              {target}
            </Text>
          )
        )}
      </FadeIn>
      {ok === null ? (
        <NextButton label={t("Kontrol et")} onPress={check} disabled={!value.trim()} />
      ) : (
        <Feedback ok={ok} sub={ok ? sentence : t("Doğru cevap: {{a}}", { a: bare(target) })} label={t("Devam")} onNext={onNext} />
      )}
    </>
  );
}

/** Listen and put the words in order. */
function ListenOrderItem({ sentence, native, art, words, tally, onAnswered, onNext }: ItemProps & { sentence: string; native: Loc }) {
  const [done, setDone] = useState(false);
  const wrong = useRef(false);
  const pics = useMemo(() => lessonWordsIn(sentence, words), [sentence, words]);
  return (
    <>
      <FadeIn>
        <StepHead tag={t("Dinle ve diz")} title={t("Ne duydun?")} sub={t("Kelimeleri duyduğun sırayla diz.")} />
      </FadeIn>
      <AudioCard text={sentence} />
      <PicStrip words={pics} />
      <TapSentenceOrder
        sentence={sentence}
        translation={gloss(native) || sentence}
        resetKey={sentence}
        onWrongAttempt={() => {
          wrong.current = true;
        }}
        onSolved={(hints) => {
          tally(!wrong.current && hints === 0);
          setDone(true);
          onAnswered();
        }}
        onWordPress={() => {}}
      />
      {done ? <Feedback ok sub={sentence} label={t("Devam")} onNext={onNext} /> : null}
    </>
  );
}

/** Write the Turkish sentence in English. */
/**
 * Write the Turkish sentence in English: the sentence in a card with Mivo, the lesson words in it as picture hints,
 * a writing box, and quick-add chips for its words (one of them does not belong).
 */
function TranslateItem({ sentence, native, art, words, tally, onAnswered, onNext }: ItemProps & { sentence: string; native: Loc }) {
  const { say: pronounce } = usePathVoice();
  const pics = useMemo(() => lessonWordsIn(sentence, words), [sentence, words]);
  const quick = useMemo(() => {
    const inside = pics.map((w) => w.en);
    const extra = words.find((w) => !inside.includes(w.en))?.en;
    return shuffle(extra ? [...inside, extra] : inside);
  }, [pics, words]);
  const [value, setValue] = useState('');
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => warmTexts([sentence]), [sentence]);
  const check = () => {
    const right = sameSentence(value, sentence);
    setOk(right);
    tally(right);
    if (right) haptics.success();
    else haptics.warning();
    Keyboard.dismiss();
    pronounce(sentence).catch(() => {});
    onAnswered();
  };
  return (
    <>
      <FadeIn>
        <StepHead tag={t("Çevir")} title={t("İngilizcesini yaz")} />
      </FadeIn>
      <FadeIn delay={40} style={styles.trCard}>
        <View style={styles.trTop}>
          <Image source={mivoHomeImages.fab} style={styles.trFace} />
          <Text style={styles.trLabel}>{t("Bu cümleyi İngilizce yaz.")}</Text>
        </View>
        <Text style={styles.trNative}>{gloss(native)}</Text>
        {pics.length ? (
          <View style={styles.trPics}>
            {pics.map((w) =>
              wordImage(w.en) ? <Image key={w.en} source={wordImage(w.en)} style={styles.trPic} resizeMode="cover" /> : null
            )}
          </View>
        ) : null}
      </FadeIn>
      <FadeIn delay={90} style={{ gap: 10 }}>
        <TextInput
          value={value}
          onChangeText={setValue}
          editable={ok === null}
          multiline
          autoCapitalize="sentences"
          autoCorrect={false}
          spellCheck={false}
          placeholder={t("İngilizcesini yaz…")}
          placeholderTextColor="#B0B0B5"
          style={[styles.translateInput, ok !== null && { borderColor: ok ? LT.ok : LT.bad, backgroundColor: ok ? LT.okTint : LT.badTint }]}
        />
        {ok === null && quick.length ? (
          <View style={styles.quickRow}>
            {quick.map((w) => (
              <Pressable
                key={w}
                onPress={() => {
                  haptics.selection();
                  setValue((v) => `${`${v.trimEnd()} ${w}`.trimStart()} `);
                }}
                style={({ pressed }) => [styles.quickChip, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
              >
                <Text style={styles.quickText}>+ {w}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </FadeIn>
      {ok === null ? (
        <NextButton label={t("Kontrol et")} onPress={check} disabled={!value.trim()} />
      ) : (
        <Feedback ok={ok} sub={ok ? sentence : t("Doğru cevap: {{a}}", { a: sentence })} label={t("Devam")} onNext={onNext} />
      )}
    </>
  );
}

/** Match three English sentences with their meanings. */
function PairsItem({ pairs, art, tally, onNext }: ItemProps & { pairs: PathWord[] }) {
  return (
    <>
      <FadeIn>
        <StepHead tag={t("Eşleştir")} title={t("Çiftleri bul")} sub={t("Her cümleyi anlamıyla eşleştir.")} />
      </FadeIn>
      <WordMatch
        words={pairs}
        onDone={(mistakes) => {
          tally(mistakes === 0);
          onNext();
        }}
      />
    </>
  );
}

/** Coral sound bars that move while the microphone records. */
function RecBars() {
  const bars = useRef(Array.from({ length: 14 }, () => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = bars.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay((i * 70) % 420),
          Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.3, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [bars]);
  return (
    <View style={styles.recBars} accessibilityElementsHidden>
      {bars.map((v, i) => (
        <Animated.View key={i} style={[styles.recBar, { transform: [{ scaleY: v }] }]} />
      ))}
    </View>
  );
}

/**
 * Mivo's say-it-with-me: Mivo says each word of a short sentence and the learner repeats it, then the whole
 * sentence ("I · like · coffee → I like coffee").
 */
function MivoSayStep({ sentence, report, onNext }: { sentence: string; report: (i: number, n: number) => void; onNext: () => void }) {
  const { say: pronounce, stop: stopVoice } = usePathVoice();
  const recorder = useVoiceRecorder();
  const items = useMemo(() => [...sentence.split(' ').map((w) => w.replace(/[^A-Za-z']/g, '')).filter(Boolean), sentence], [sentence]);
  const [idx, setIdx] = useState(0);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState('');
  const ring = useLoop(recorder.isRecording, 1200);
  const breathe = useLoop(true, 1500, true);
  const item = items[idx];
  const whole = idx === items.length - 1;

  useEffect(() => {
    report(idx, items.length);
    setResult(null);
    setError(null);
    setHeard('');
    const id = setTimeout(() => pronounce(item, { rate: whole ? 0.8 : 0.7 }).catch(() => {}), 120);
    warmTexts([items[idx + 1]]);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const toggle = async () => {
    if (checking) return;
    if (!recorder.isRecording) {
      setResult(null);
      setError(null);
      haptics.light();
      stopVoice(); // Mivo's voice must not end up in the recording
      await recorder.start();
      return;
    }
    const uri = await recorder.stop();
    if (!uri) return;
    setChecking(true);
    try {
      const form = new FormData();
      form.append('audio', new File(uri) as unknown as Blob);
      const { transcript } = await api.postForm<TranscribeResponse>('/chat/transcribe', form);
      setHeard(transcript.trim());
      const said = tokens(transcript);
      const want = tokens(item);
      const hits = want.filter((w) => said.some((s) => closeWord(s, w))).length;
      const ok = whole ? hits / Math.max(1, want.length) >= 0.7 : hits > 0;
      setResult(ok);
      playSfx(ok ? 'correct' : 'wrong');
      if (ok) haptics.success();
      else haptics.warning();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Ses kontrol edilemedi. Tekrar dene."));
    } finally {
      setChecking(false);
    }
  };
  const next = () => (idx + 1 >= items.length ? onNext() : setIdx(idx + 1));

  return (
    <>
      <View style={styles.sayPills}>
        {items.map((it, i) => (
          <View key={i} style={[styles.sayPill, i < idx && styles.sayPillDone, i === idx && styles.sayPillNow]}>
            {i < idx ? <Ionicons name="checkmark" size={12} color="#9A6200" /> : null}
            <Text style={[styles.sayPillText, i < idx && { color: '#9A6200' }, i === idx && { color: '#FFFFFF' }]} numberOfLines={1}>
              {i === items.length - 1 ? t("Bütün cümle") : it}
            </Text>
          </View>
        ))}
      </View>
      <FadeIn style={styles.sayMivo}>
        <Animated.View style={[styles.sayHalo, { transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] }]}>
          <Image source={mivoHomeImages.fab} style={styles.sayFace} />
        </Animated.View>
        <Text style={styles.sayLine}>{whole ? t("Şimdi hepsini birden söyle!") : t("Benden sonra tekrar et.")}</Text>
      </FadeIn>
      <FadeIn key={`m${idx}`} from={10} style={styles.sayCard}>
        <Text style={[styles.sayText, !whole && styles.sayWordBig, result === true && styles.sayHit, result === false && styles.sayMiss]}>{item}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => pronounce(item, { rate: whole ? 0.8 : 0.7 }).catch(() => {})}
            disabled={recorder.isRecording || checking}
            style={[styles.listen, (recorder.isRecording || checking) && { opacity: 0.4 }]}
            accessibilityRole="button"
          >
            <Ionicons name="volume-medium" size={16} color={LT.ink} />
            <Text style={styles.listenText}>{t("Dinle")}</Text>
          </Pressable>
          <Pressable
            onPress={() => pronounce(item, { rate: 0.5 }).catch(() => {})}
            disabled={recorder.isRecording || checking}
            style={[styles.listenSlow, (recorder.isRecording || checking) && { opacity: 0.4 }]}
            accessibilityRole="button"
          >
            <Text style={styles.listenText}>{t("Yavaş")}</Text>
          </Pressable>
        </View>
      </FadeIn>
      {recorder.isRecording ? <RecBars /> : null}
      <View style={{ alignItems: 'center', gap: 12 }}>
        <View style={styles.micWrap}>
          {recorder.isRecording
            ? [0, 0.5].map((offset) => {
                const v = Animated.modulo(Animated.add(ring, offset), 1);
                return (
                  <Animated.View
                    key={offset}
                    pointerEvents="none"
                    style={[
                      styles.micRing,
                      {
                        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0] }),
                        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }],
                      },
                    ]}
                  />
                );
              })
            : null}
          <Pressable
            onPress={toggle}
            disabled={checking || recorder.permissionDenied}
            style={({ pressed }) => [styles.mic, recorder.isRecording && styles.micRec, pressed && { transform: [{ scale: 0.95 }] }]}
            accessibilityRole="button"
            accessibilityLabel={recorder.isRecording ? t("Durdur") : t("Söyle")}
          >
            {checking ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name={recorder.isRecording ? 'stop' : 'mic'} size={34} color="#FFFFFF" />}
          </Pressable>
        </View>
        <Text style={[styles.note, result === true && styles.noteOk, result === false && styles.noteBad]}>
          {recorder.permissionDenied
            ? t("Mikrofon izni kapalı. Ayarlardan açabilir ya da bu adımı geçebilirsin.")
            : recorder.isRecording
              ? t("Dinliyorum… bitince tekrar bas.")
              : result === true
                ? t("Harika! 🎉")
                : result === false
                  ? heard
                    ? t("Tam duyamadım. Bir daha dene ya da devam et.")
                    : t("Sesin bana hiç ulaşmadı. Telefonu biraz yaklaştırıp tekrar dene.")
                  : (error ?? t("Mikrofona bas ve söyle."))}
        </Text>
        {result === false && heard ? <Text style={styles.heardText}>{t("Duyduğum: “{{text}}”", { text: heard })}</Text> : null}
      </View>
      {result !== null || error || recorder.permissionDenied ? (
        <NextButton label={whole ? t("Dersi bitir") : t("Sıradaki")} onPress={next} tone={result ? 'ok' : 'brand'} />
      ) : (
        <Pressable onPress={onNext} hitSlop={8} accessibilityRole="button">
          <Text style={styles.skip}>{t("Şu an konuşamıyorum, geç")}</Text>
        </Pressable>
      )}
    </>
  );
}

/* ---------------- Between parts / results ---------------- */

const REWARD_DELAY = 620;

function CelebrationHero({ celebration, size }: { celebration: Celebration; size: number }) {
  const entrance = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const reveal = Animated.timing(entrance, {
      toValue: 1, delay: 200, duration: 380, easing: Easing.out(Easing.back(1.15)), useNativeDriver: true,
    });
    reveal.start();
    return () => reveal.stop();
  }, [entrance]);

  const haloSize = size * 0.82;
  return (
    <Animated.View
      style={{
        marginBottom: -size * (celebration.after === 3 ? 0.04 : 0.12),
        opacity: entrance.interpolate({ inputRange: [0, 0.7], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [25, 0] }) },
          { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
        ],
      }}
    >
      <View
        pointerEvents="none"
        style={[styles.celebrationHalo, { width: haloSize, height: haloSize, top: size * 0.3, borderRadius: haloSize / 2 }]}
      >
        <View style={styles.celebrationHaloFill} />
      </View>
      <StarBuddy stars={celebration.after} animateFrom={celebration.before} rewardDelay={REWARD_DELAY} size={size} transparent />
    </Animated.View>
  );
}

function celebrationReveal(progress: Animated.Value, start: number, end: number, distance: number) {
  const inputRange = [start, (start + end) / 2, end];
  return {
    opacity: progress.interpolate({ inputRange, outputRange: [0, 0.75, 1], extrapolate: 'clamp' }),
    transform: [
      { translateY: progress.interpolate({ inputRange, outputRange: [distance, distance * 0.25, 0], extrapolate: 'clamp' }) },
    ],
  };
}

/** A full-screen interlude after words or grammar. */
function PartCard({ celebration, part, nextMinutes, onNext, onLater }: { celebration: Celebration; part: number; nextMinutes: number; onNext: () => void; onLater: () => void }) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const [actionsReady, setActionsReady] = useState(false);
  const copyStart = celebration.after > celebration.before ? REWARD_DELAY + 300 : 500;
  const actionsStart = copyStart + 220;
  const duration = actionsStart + 260;
  useEffect(() => {
    const entrance = Animated.timing(progress, { toValue: duration, duration, easing: Easing.linear, useNativeDriver: true });
    entrance.start(({ finished }) => {
      if (finished) setActionsReady(true);
    });
    return () => entrance.stop();
  }, [duration, progress]);

  const names = PART_NAMES();
  const titles = [t("Kelimeler cebinde!"), t("Dil bilgisi tamam!")];
  return (
    <View style={styles.container}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, celebrationReveal(progress, 0, 300, 32)]}>
        <LinearGradient colors={['#FFE4D2', '#FFF5EA', '#FFFCF7']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <SafeAreaView style={styles.celebrationSafeArea}>
        <ScrollView contentContainerStyle={styles.celebrationContent} showsVerticalScrollIndicator={false}>
          <View style={styles.celebrationMain}>
            <CelebrationHero celebration={celebration} size={Math.min(324, width - 48, height * 0.45)} />
            <Animated.View style={[styles.celebrationCopy, celebrationReveal(progress, copyStart, copyStart + 260, 16)]}>
              <Text accessibilityRole="header" style={styles.celebrationTitle}>{titles[part - 1]}</Text>
              <Text style={styles.celebrationSub}>{t("Sırada: {{name}} · ~{{n}} dk", { name: names[part], n: nextMinutes })}</Text>
              {part === 2 ? (
                <View style={styles.celebrationNote}>
                  <Ionicons name="lock-open" size={15} color="#15803D" />
                  <Text style={styles.celebrationNoteText}>{t("Bir sonraki bölümün kilidi açıldı.")}</Text>
                </View>
              ) : null}
            </Animated.View>
          </View>
          <Animated.View
            style={[styles.celebrationActions, celebrationReveal(progress, actionsStart, duration, 20)]}
            pointerEvents={actionsReady ? 'auto' : 'none'}
            importantForAccessibility={actionsReady ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={!actionsReady}
          >
            <NextButton label={t("Devam et")} onPress={onNext} />
            <Pressable onPress={onLater} style={styles.celebrationLater} accessibilityRole="button">
              <Text style={styles.celebrationLaterText}>{t("Sonra devam ederim")}</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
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

function DoneStep({ stepId, episode, celebration, right, total, onExit }: { stepId: string; episode: PathEpisode; celebration: Celebration; right: number; total: number; onExit: () => void }) {
  const { width, height } = useWindowDimensions();
  const queryClient = useQueryClient();
  const saved = useRef(false);
  const { data: profile } = useQuery({ queryKey: ['me'], queryFn: () => api.get<ProfileOut>('/me') });
  const navigation = useNavigation<{ navigate: (screen: 'FreeChatRoom' | 'Paywall', params?: object) => void }>();
  const { transitionTo } = useMivoTransition();
  /** What Mivo gets to talk about this episode: its title, grammar, words and what happened (the next episode's recap). */
  const storyFocus = useMemo(() => {
    const level = PATH_LEVELS.find((l) => flatSteps(l).some((f) => f.step.id === stepId));
    if (!level) return { title: loc(episode.title), grammar: loc(episode.grammar), words: episode.words.slice(0, 8).map((w) => w.en) };
    const steps = flatSteps(level);
    const i = steps.findIndex((f) => f.step.id === stepId);
    const after = steps.slice(i + 1).find((f) => f.step.kind === 'reading')?.step;
    return {
      title: loc(episode.title),
      grammar: loc(episode.grammar),
      story: loc(level.story.title),
      summary: after && after.kind === 'reading' && after.episode.recap ? loc(after.episode.recap) : undefined,
      words: episode.words.slice(0, 8).map((w) => w.en),
    };
  }, [stepId, episode]);
  const talkWithMivo = () => {
    trackEvent('mivo_chat_opened', { with_story: true, from: 'lesson_done' });
    transitionTo(() => navigation.navigate('FreeChatRoom', { storyFocus }), t("Mivo ile Sohbet Başlıyor…"));
  };
  // The unit this episode belongs to, and how far into it the learner is now (this episode counts as done).
  const unitInfo = useMemo(() => {
    for (const level of PATH_LEVELS) {
      const hit = flatSteps(level).find((f) => f.step.id === stepId);
      if (hit) return { number: hit.unit.number, ids: hit.unit.steps.map((x) => x.id) };
    }
    return null;
  }, [stepId]);
  const [unitDone, setUnitDone] = useState<{ before: number; now: number } | null>(null);
  useEffect(() => {
    if (!unitInfo) return;
    void loadPathProgress().then((p) => {
      const doneElse = unitInfo.ids.filter((id) => id !== stepId && starsOf(p, id) > 0).length;
      setUnitDone({ before: doneElse, now: doneElse + 1 });
    });
  }, [unitInfo, stepId]);
  const unitFill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!unitDone || !unitInfo) return;
    const total = unitInfo.ids.length;
    unitFill.setValue(unitDone.before / total);
    const id = setTimeout(
      () => Animated.timing(unitFill, { toValue: unitDone.now / total, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(),
      1500
    );
    return () => clearTimeout(id);
  }, [unitDone, unitInfo, unitFill]);
  const unitComplete = !!unitDone && !!unitInfo && unitDone.now >= unitInfo.ids.length;

  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    setTimeout(() => preloadStep(nextStepOf(stepId)), 2500);
    postQueued('/progress/log-practice')
      .then(() => queryClient.invalidateQueries({ queryKey: ['me'] }))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    onExit();
    // Back on the path after the first finished lesson: the Pro offer, once (value first, then the offer).
    void offerProAfterFirstLesson(() => navigation.navigate('Paywall'));
    // After a later one: the store rating sheet may appear over the home (once).
    setTimeout(() => void noteLessonFinished(), 900);
  };
  const share = () =>
    void Share.share({
      message: t("Spekvia'da \"{{title}}\" bölümünü bitirdim! İngilizceyi hikâyelerle öğreniyorum 📖 https://spekvia.com", {
        title: loc(episode.title),
      }),
    });

  return (
    <View style={styles.done}>
      {/* Top: what was earned on the left, share and close on the right (no scrolling, no big button) */}
      <View style={styles.doneTop}>
        <FadeIn delay={1700} style={styles.doneTopChips}>
          <View style={[styles.doneChip, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
            <Ionicons name="sparkles" size={14} color="#D97706" />
            <CountUp to={ACTIVITY_XP} delay={1800} style={[styles.doneChipText, { color: '#B45309' }]} />
            <Text style={[styles.doneChipText, { color: '#B45309' }]}>XP</Text>
          </View>
          {total > 0 ? (
            <View style={styles.doneChip}>
              <Ionicons name="checkmark-circle" size={15} color={colors.success} />
              <Text style={styles.doneChipText}>
                {right}/{total}
              </Text>
            </View>
          ) : null}
        </FadeIn>
        <View style={{ flex: 1 }} />
        <Pressable onPress={share} style={styles.doneTopBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Paylaş")}>
          <Ionicons name="share-social" size={19} color={LT.ink} />
        </Pressable>
        <Pressable onPress={finish} style={styles.doneTopBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Yola dön")}>
          <Ionicons name="close" size={22} color={LT.ink} />
        </Pressable>
      </View>

      <CelebrationHero celebration={celebration} size={Math.min(268, width - 48, height * 0.39)} />
      <FadeIn delay={REWARD_DELAY + 300} style={{ alignItems: 'center' }}>
        <Text style={styles.coverKicker}>{t("Bölüm {{n}}", { n: episode.number })}</Text>
        <Text style={styles.doneTitle}>{t("Tamamlandı!")}</Text>
      </FadeIn>

      {/* Progress in the unit: bars rise and the unit bar fills to where this episode brought you */}
      {unitInfo && unitDone ? (
        <FadeIn delay={1300} style={styles.bigCard}>
          <LottieMoment source={lottieAnims.levelUp} size={74} style={{ marginVertical: -8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.bigKicker}>{t("ÜNİTE {{n}}", { n: unitInfo.number })}</Text>
            <Text style={styles.bigTitle}>{unitComplete ? t("Ünite tamamlandı!") : t("{{done}}/{{total}} adım", { done: unitDone.now, total: unitInfo.ids.length })}</Text>
            <View style={styles.bigTrack}>
              <Animated.View style={[styles.bigFill, { width: unitFill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
            </View>
          </View>
        </FadeIn>
      ) : null}

      {/* The streak, big: the flame burns next to the day count */}
      {profile?.streak_count ? (
        <FadeIn delay={1500} style={[styles.bigCard, styles.streakCard]}>
          <LottieMoment source={lottieAnims.streak} size={80} loop style={{ marginVertical: -10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.streakNum}>
              {profile.streak_count} <Text style={styles.streakUnit}>{t("günlük seri")}</Text>
            </Text>
            <Text style={styles.streakSub}>{t("Yarın da gel, alev sönmesin!")}</Text>
          </View>
        </FadeIn>
      ) : null}

      {/* Talk about this very episode with Mivo, while it is fresh */}
      <FadeIn delay={1900} style={{ alignSelf: 'stretch' }}>
        <Pressable onPress={talkWithMivo} style={({ pressed }) => [styles.talkCard, pressed && { opacity: 0.9 }]} accessibilityRole="button">
          <Image source={mivoHomeImages.fab} style={styles.talkFace} resizeMode="cover" />
          <View style={{ flex: 1 }}>
            <Text style={styles.talkTitle}>{t("Bu bölümü Mivo ile konuş")}</Text>
            <Text style={styles.talkSub} numberOfLines={2}>
              {t("Hikâyede ne oldu? Öğrendiklerini sesli kullan.")}
            </Text>
          </View>
          <View style={styles.talkMic}>
            <Ionicons name="mic" size={20} color="#FFFFFF" />
          </View>
        </Pressable>
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  talkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: LT.accentTint,
    borderWidth: 1.5,
    borderColor: LT.accentLine,
  },
  talkFace: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF' },
  talkTitle: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: LT.ink },
  talkSub: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: LT.accentDeep, marginTop: 1 },
  talkMic: { width: 42, height: 42, borderRadius: 21, backgroundColor: LT.accent, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: FLOOR },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 10, paddingTop: 6, paddingBottom: 10, minHeight: 50 },
  bar: { flex: 1, height: 12, borderRadius: 6, backgroundColor: LT.line, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: '#FBBF24' },
  muteBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  sheetHost: { position: 'absolute', left: 0, right: 0, bottom: 0 },

  page: { gap: 16 },
  formula: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 6 },
  formulaItem: { flexDirection: 'row', alignItems: 'center' },
  formulaPlus: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: LT.ink, marginHorizontal: 6 },
  formulaChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  formulaChipRest: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: LT.line },
  formulaText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: '#FFFFFF' },
  body: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  note: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: LT.muted, textAlign: 'center' },
  noteOk: { color: '#15803D', fontFamily: fonts.headingBold },
  noteBad: { color: '#B45309' },
  heardText: { fontFamily: fonts.bodyRegular, fontSize: 14, color: LT.muted, textAlign: 'center', fontStyle: 'italic' },
  skip: { fontFamily: fonts.bodyMedium, fontSize: 14, color: LT.muted, textAlign: 'center', textDecorationLine: 'underline' },

  hero: { marginHorizontal: -spacing.md, marginTop: -6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  heroClip: { width: '100%', height: '100%', overflow: 'hidden' },
  heroFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  coverFallback: { alignItems: 'center', justifyContent: 'flex-end' },
  coverText: { alignItems: 'center', marginTop: -28 },
  coverKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1.2, color: LT.accent, textTransform: 'uppercase' },
  coverTitle: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, lineHeight: 38, color: LT.ink, textAlign: 'center', marginTop: 4 },
  coverLine: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22, color: LT.muted, textAlign: 'center', marginTop: 4 },
  stops: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  stopsLine: { position: 'absolute', top: 29, left: '16%', right: '16%', height: 3, borderRadius: 2, backgroundColor: LT.lineSoft },
  stop: { flex: 1, alignItems: 'center', gap: 2 },
  stopBadge: { width: 60, height: 60, borderRadius: 30, backgroundColor: LT.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  stopBadgeNow: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: LT.accentLine },
  stopImg: { width: 50, height: 50 },
  stopName: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.muted, marginTop: 2 },
  stopMin: { fontFamily: fonts.bodyMedium, fontSize: 12, color: LT.muted },
  intro: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  introBadge: { width: 96, height: 96 },
  introKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1.1, color: LT.accent, textTransform: 'uppercase' },
  introTitle: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center', marginTop: 6 },
  introLine: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 23, color: LT.muted, textAlign: 'center', marginTop: 6, paddingHorizontal: 12 },

  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: LT.accentTint, alignItems: 'center', justifyContent: 'center' },
  stepMivo: { width: 56, height: 56, marginVertical: -6 },
  stepTitle: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: LT.ink },
  stepSub: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: LT.muted },

  next: { backgroundColor: LT.ink, borderRadius: 28, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: 4, paddingHorizontal: 20 },
  nextOk: { backgroundColor: LT.ok },
  nextBad: { backgroundColor: LT.bad },
  nextOff: { backgroundColor: LT.surfaceAlt },
  nextText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },

  feedback: { borderRadius: 22, padding: 16, gap: 14, borderWidth: 1.5 },
  // The answer panel risen over the bottom of the screen: a card with a soft shadow above it.
  feedbackFloating: { borderRadius: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 0, paddingHorizontal: 20, paddingTop: 22, gap: 16, shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 22, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
  feedbackOk: { backgroundColor: LT.okTint, borderColor: '#BBF7D0' },
  feedbackBad: { backgroundColor: LT.badTint, borderColor: '#FECDD3' },
  feedbackHelp: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  feedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  feedbackIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  feedbackIconOk: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.success, overflow: 'hidden' },
  feedbackTitle: { fontFamily: fonts.headingBold, fontSize: 20 },
  feedbackSub: { fontFamily: fonts.bodyMedium, fontSize: 15, color: LT.body, marginTop: 2 },

  pickPic: {
    alignSelf: 'center',
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: LT.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickMeaning: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, color: LT.ink, textAlign: 'center', padding: 16 },
  deckImg: { width: '100%', height: '100%' },
  cardBack: { alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%' },
  cardBackImg: { width: 92, height: 92, borderRadius: 22, marginBottom: 4 },
  cardBackWord: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  cardBackMeaning: { fontFamily: fonts.bodyMedium, fontSize: 18, color: LT.body, textAlign: 'center' },
  cardBackPlay: { marginTop: 6, width: 38, height: 38, borderRadius: 19, backgroundColor: LT.surfaceAlt, alignItems: 'center', justifyContent: 'center' },

  headArtWrap: { width: 48, height: 48, borderRadius: 24, padding: 2, backgroundColor: LT.accentTint },
  headArt: { width: 46, height: 46, borderRadius: 14, backgroundColor: LT.accentTint },
  picStrip: { alignItems: 'center', gap: 6 },
  picStripLabel: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: LT.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
  picStripRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  picStripItem: { width: 84, height: 84, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: LT.accentTint, overflow: 'hidden' },
  picStripImg: { width: '100%', height: '100%' },

  learnWord: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  learnMeaning: { fontFamily: fonts.bodyMedium, fontSize: 18, color: LT.muted, textAlign: 'center', marginTop: 2 },
  learnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  learnPlay: { width: 44, height: 44, borderRadius: 22, backgroundColor: LT.accentTint, alignItems: 'center', justifyContent: 'center' },
  learnDots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  learnDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: LT.line },
  learnDotOn: { width: 22, backgroundColor: LT.accent },
  learnDotDone: { backgroundColor: LT.accentLine },

  typePrompt: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 4 },
  typeCard: { width: 168, height: 168, borderRadius: 28, overflow: 'hidden', backgroundColor: '#F3E6D3' },
  typeMeaning: { fontFamily: fonts.headingBold, fontSize: 24, letterSpacing: -0.5, color: LT.ink },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  slot: { width: 46, height: 58, borderRadius: 14, borderWidth: 2, borderColor: LT.surfaceAlt, backgroundColor: LT.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  slotFilled: { borderColor: LT.ink, backgroundColor: '#FFFFFF' },
  slotSolved: { borderColor: LT.ok, backgroundColor: LT.okTint, borderStyle: 'solid' },
  slotGap: { width: 14, height: 58, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, color: LT.ink },
  helpBtn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: LT.surfaceAlt, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 4 },
  helpText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.ink },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingVertical: 6 },
  tile: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderBottomWidth: 4, borderColor: LT.line, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontFamily: fonts.headingBold, color: LT.ink },
  slotNow: { borderStyle: 'dashed', borderColor: LT.ink, backgroundColor: '#FFF7F3' },

  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: LT.lineSoft },
  saveRowOn: {},
  check: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: LT.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: LT.ink, borderColor: LT.ink },
  saveImg: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F3E6D3' },
  saveEn: { fontFamily: fonts.headingBold, fontSize: 16, color: LT.ink },
  saveNative: { fontFamily: fonts.bodyRegular, fontSize: 13, color: LT.muted },
  saveHave: { fontFamily: fonts.bodyMedium, fontSize: 12, color: LT.muted },
  saveHear: { width: 40, height: 40, borderRadius: 20, backgroundColor: LT.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  saveWhy: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 6 },
  saveWhyText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: LT.muted },
  savedBadge: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: LT.ink, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12, marginTop: 4 },
  savedBadgeText: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: '#FFFFFF' },

  mivoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  mivoImg: { width: 90, height: 90 },
  bubble: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 20, borderBottomLeftRadius: 4, padding: 14, borderWidth: 1, borderColor: LT.accentTint },
  bubbleKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.5, color: LT.accent, textTransform: 'uppercase' },
  bubbleTitle: { fontFamily: fonts.headingSemiBold, fontSize: 18, lineHeight: 24, color: LT.ink, marginTop: 2 },
  tipCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 12, borderWidth: 1, borderColor: LT.accentTint },
  tipHighlight: { flex: 1, fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 30, color: LT.ink },
  tipMark: { color: LT.peachInk, backgroundColor: LT.accentLine },
  tipRule: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 23, color: LT.body },
  examples: { gap: 8 },
  example: { borderLeftWidth: 3, borderLeftColor: LT.accentLine, paddingLeft: 10 },
  exampleEn: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: LT.ink },
  exampleNative: { fontFamily: fonts.bodyRegular, fontSize: 14, color: LT.muted },
  mistake: { backgroundColor: '#FFF7ED', borderRadius: 14, padding: 12, gap: 8 },
  mistakeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mistakeTag: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  mistakeLine: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 16 },
  mistakeWrong: { color: '#DC2626', textDecorationLine: 'line-through' },
  mistakeRight: { color: '#16A34A' },
  mistakeWhy: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: '#9A3412' },

  tableCard: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 6, borderWidth: 2, borderColor: LT.line },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: LT.surfaceAlt },
  tableCell: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 18 },
  tableAsk: { fontFamily: fonts.headingBold },
  tableAnswer: { fontFamily: fonts.headingSemiBold, fontSize: 18 },
  tableGap: { minWidth: 64, height: 34, borderRadius: 10, backgroundColor: LT.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  tableGapText: { fontFamily: fonts.headingSemiBold, fontSize: 18, color: '#FFFFFF', marginTop: -6 },
  tableNative: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: LT.body, textAlign: 'center' },

  ruleCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 2, borderColor: LT.accentTint },
  ruleFace: { width: 34, height: 34, borderRadius: 17 },
  ruleText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: LT.body },

  storyCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, gap: 4, borderWidth: 1, borderColor: LT.accentTint },
  sentence: { paddingVertical: 8, paddingRight: 30, paddingLeft: 10, borderBottomWidth: 1, borderBottomColor: LT.surfaceAlt, borderLeftWidth: 3, borderLeftColor: 'transparent' },
  sentenceNow: { borderLeftColor: LT.accent, backgroundColor: '#F8FAFF' },
  readLineSpoken: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  speaker: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: LT.accent, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  sentenceText: { fontFamily: fonts.bodyMedium, fontSize: 18, lineHeight: 28, color: LT.ink },
  newWord: { fontFamily: fonts.headingBold, textDecorationLine: 'underline' },
  sentenceNative: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: LT.muted, marginTop: 4 },
  replay: { position: 'absolute', right: 0, top: 10 },
  wordTip: { backgroundColor: LT.ink, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  wordTipText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: '#FFFFFF' },

  qCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 6, borderWidth: 1.5, borderColor: LT.lineSoft },
  qText: { fontFamily: fonts.headingBold, fontSize: 22, letterSpacing: -0.4, lineHeight: 28, color: LT.ink },
  qNative: { fontFamily: fonts.bodyRegular, fontSize: 14, color: LT.muted },
  options: { gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 16, paddingHorizontal: 18, borderWidth: 1.5, borderBottomWidth: 4, borderColor: LT.line },
  optionOk: { backgroundColor: LT.okTint, borderColor: LT.ok },
  optionBad: { backgroundColor: LT.badTint, borderColor: LT.bad },
  optionDim: { opacity: 0.45 },
  optionText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 16, color: LT.ink },
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  pill: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 25, height: 50, paddingHorizontal: 18, borderWidth: 1.5, borderBottomWidth: 3, borderColor: LT.line },
  pillText: { fontFamily: fonts.headingBold, fontSize: 17, color: LT.ink },

  sayCard: { backgroundColor: '#FFFFFF', borderRadius: 28, paddingVertical: 24, paddingHorizontal: 20, gap: 16, alignItems: 'center', borderWidth: 1, borderColor: LT.lineSoft, shadowColor: '#000000', shadowOpacity: 0.07, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  sayCount: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.5, color: LT.muted, textTransform: 'uppercase' },
  sayText: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, lineHeight: 33, color: LT.ink, textAlign: 'center' },
  sayHit: { color: LT.okInk },
  sayMiss: { color: LT.badInk },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: LT.accentTint, borderRadius: 18, height: 36, paddingHorizontal: 14 },
  listenText: { fontFamily: fonts.headingBold, fontSize: 13, color: LT.ink },
  micWrap: { width: 130, height: 130, alignItems: 'center', justifyContent: 'center' },
  micRing: { position: 'absolute', width: 88, height: 88, borderRadius: 44, backgroundColor: '#FF385C' },
  mic: { width: 88, height: 88, borderRadius: 44, backgroundColor: LT.ink, alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  micRec: { backgroundColor: '#FF385C' },

  done: { alignItems: 'center', gap: 11, paddingTop: 4 },
  doneTitle: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, color: LT.ink, textAlign: 'center' },
  doneSub: { fontFamily: fonts.bodyMedium, fontSize: 14, color: LT.muted, textAlign: 'center', marginTop: 4 },
  doneTop: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneTopChips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doneTopBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#EDE7DD' },
  bigCard: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1.5, borderColor: '#EDE7DD' },
  bigKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1.2, color: '#C9533A' },
  bigTitle: { fontFamily: fonts.headingBold, fontSize: 22, letterSpacing: -0.4, color: LT.ink, marginTop: 1 },
  bigTrack: { height: 10, borderRadius: 5, backgroundColor: '#F1EDE6', overflow: 'hidden', marginTop: 8 },
  bigFill: { height: '100%', borderRadius: 5, backgroundColor: '#F4C152' },
  streakCard: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  streakNum: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, lineHeight: 38, color: '#C2410C' },
  streakUnit: { fontFamily: fonts.headingSemiBold, fontSize: 18, color: '#C2410C' },
  streakSub: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#9A3412', marginTop: 1 },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  doneChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: LT.line },
  doneChipText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.ink },
  badgeSmall: { width: 66, height: 66 },
  badgeMid: { width: 84, height: 84 },
  badgeBig: { width: 104, height: 104 },
  doneStats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  doneStat: { minWidth: 100, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 2, borderColor: LT.line },
  doneStatNum: { fontFamily: fonts.headingBold, fontSize: 22, letterSpacing: -0.4, color: LT.ink },
  shareBtn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 6 },
  shareText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.accent },
  doneStatLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: LT.muted, marginTop: 2 },
  celebrationSafeArea: { flex: 1 },
  celebrationContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 24,
  },
  celebrationMain: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  celebrationHalo: { position: 'absolute', alignSelf: 'center', borderWidth: 1, borderColor: '#EDBB984D', padding: 14 },
  celebrationHaloFill: { flex: 1, borderRadius: 999, backgroundColor: '#FFDABF80' },
  celebrationCopy: { alignItems: 'center', gap: 8 },
  celebrationTitle: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.6, color: LT.ink, textAlign: 'center' },
  celebrationSub: { fontFamily: fonts.bodyMedium, fontSize: 16, color: '#664B52', textAlign: 'center' },
  celebrationNote: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0FDF4', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
  },
  celebrationNoteText: { flexShrink: 1, fontFamily: fonts.headingSemiBold, fontSize: 14, color: '#15803D' },
  celebrationActions: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 4 },
  celebrationLater: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  celebrationLaterText: { fontFamily: fonts.headingSemiBold, fontSize: 16, color: '#664B52', textAlign: 'center' },
  audioCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, borderWidth: 1, borderColor: LT.accentTint },
  audioIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: LT.accent, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: LT.accentDeep },
  wave: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40 },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: LT.accentLine },
  audioHint: { fontFamily: fonts.bodyRegular, fontSize: 12, color: LT.muted, textAlign: 'center', marginTop: 6 },
  readHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  readArtWrap: { width: 72, height: 72, borderRadius: 36, padding: 3, backgroundColor: LT.accentTint },
  readArt: { width: 66, height: 66, borderRadius: 33 },
  readPlay: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: LT.accentTint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  readPlayText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.accent },
  readLine: { paddingVertical: 6, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: 12 },
  dictCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 10, rowGap: 14, backgroundColor: '#FFF7F3', borderRadius: 26, paddingVertical: 24, paddingHorizontal: 20 },
  dictWord: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 44, letterSpacing: -0.5, color: LT.ink },
  dictAnswer: { textDecorationLine: 'underline' },
  dictInput: { height: 44, fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: -0.5, color: LT.ink, borderBottomWidth: 3, borderBottomColor: LT.ink, paddingVertical: 0, paddingHorizontal: 4, textAlign: 'center' },
  translateInput: { minHeight: 104, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 2, borderColor: LT.ink, paddingHorizontal: 16, paddingVertical: 14, fontFamily: fonts.headingBold, fontSize: 19, color: LT.ink, textAlignVertical: 'top' },
  sayDots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  sayDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: LT.line },
  sayDotDone: { backgroundColor: '#22C55E' },
  sayDotNow: { backgroundColor: LT.accent, transform: [{ scale: 1.3 }] },
  sayWordBig: { fontSize: 44, lineHeight: 52 },
  stepKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 1, color: LT.muted, textTransform: 'uppercase' },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  gridCell: { width: '48.5%' },
  keyTile: { height: 62, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1.5, borderBottomWidth: 4, borderColor: LT.line, paddingHorizontal: 10 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeMeaningRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typePlay: { width: 36, height: 36, borderRadius: 18, backgroundColor: LT.accentTint, alignItems: 'center', justifyContent: 'center' },
  saveList: { borderRadius: 22, borderWidth: 1, borderColor: LT.lineSoft, paddingHorizontal: 14 },
  tipHero: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: LT.accentTint, borderRadius: 22, paddingVertical: 16, paddingLeft: 18, paddingRight: 14 },
  tipPlay: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  tipRuleBold: { fontFamily: fonts.headingBold, color: LT.ink },
  exBubble: { maxWidth: '88%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  exBubbleL: { backgroundColor: LT.accentTint, borderRadius: 20, borderBottomLeftRadius: 6 },
  exBubbleR: { backgroundColor: LT.lavTint, borderRadius: 20, borderBottomRightRadius: 6 },
  exEn: { fontFamily: fonts.headingBold, fontSize: 17 },
  exNative: { fontFamily: fonts.bodyRegular, fontSize: 13, color: LT.muted },
  warn: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#F2C9BC', paddingVertical: 12, paddingHorizontal: 14 },
  warnLine: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: LT.ink },
  warnWrong: { color: LT.badInk, textDecorationLine: 'line-through' },
  warnRight: { color: LT.ink, fontFamily: fonts.headingBold },
  warnWhy: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, color: LT.muted },
  reelCard: { backgroundColor: LT.surfaceAlt, borderRadius: 26, paddingHorizontal: 10, overflow: 'hidden' },
  reelBand: { position: 'absolute', left: 6, right: 6, top: ROW_H, height: ROW_H, borderRadius: 18, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  reelRow: { height: ROW_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  reelCell: { fontFamily: fonts.headingSemiBold, fontSize: 19, color: LT.body },
  reelChip: { height: 40, minWidth: 64, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  reelChipText: { fontFamily: fonts.headingBold, fontSize: 19 },
  reelGap: { width: 76, height: 40, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: LT.ink, backgroundColor: '#FFFFFF' },
  replayBtn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: LT.line },
  replayText: { fontFamily: fonts.headingBold, fontSize: 13, color: LT.ink },
  chooseHero: { alignItems: 'center', gap: 10, paddingVertical: 18 },
  chooseLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10, rowGap: 8 },
  chooseWord: { fontFamily: fonts.headingBold, fontSize: 30, letterSpacing: -0.7, color: LT.ink },
  chooseSlot: { minWidth: 84, height: 50, paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: LT.ink, alignItems: 'center', justifyContent: 'center' },
  chooseSlotOn: { borderStyle: 'solid', borderColor: LT.accentLine, backgroundColor: LT.accentTint },
  chooseSlotOk: { borderStyle: 'solid', borderColor: LT.ok, backgroundColor: LT.okTint },
  chooseSlotBad: { borderStyle: 'solid', borderColor: LT.bad, backgroundColor: LT.badTint },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 62, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: LT.line, backgroundColor: '#FFFFFF' },
  radioRowOn: { borderWidth: 2, borderColor: LT.ink, paddingHorizontal: 17 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: LT.lineStrong },
  radioOn: { borderWidth: 7, borderColor: LT.ink },
  radioText: { fontFamily: fonts.headingBold, fontSize: 19, color: LT.ink },
  playAll: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: LT.ink },
  playAllText: { fontFamily: fonts.headingBold, fontSize: 13, color: '#FFFFFF' },
  chatName: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 0.6, color: LT.muted, textTransform: 'uppercase', marginTop: 4 },
  chatRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  chatBubble: { maxWidth: 260, paddingVertical: 10, paddingHorizontal: 14 },
  chatL: { borderRadius: 18, borderBottomLeftRadius: 6 },
  chatR: { borderRadius: 18, borderBottomRightRadius: 6 },
  chatText: { fontFamily: fonts.headingSemiBold, fontSize: 16, lineHeight: 22, color: LT.ink },
  chatNative: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 18, color: LT.muted, marginTop: 4 },
  narr: { alignSelf: 'center', maxWidth: '92%', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 14, backgroundColor: LT.surfaceAlt },
  narrNow: { backgroundColor: LT.line },
  narrText: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: LT.body, textAlign: 'center' },
  qSheet: { backgroundColor: '#FFFFFF', borderRadius: 26, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18, gap: 12, shadowColor: '#000000', shadowOpacity: 0.07, shadowRadius: 22, shadowOffset: { width: 0, height: -4 }, elevation: 4, marginTop: 4 },
  qSheetHandle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: LT.line },
  qHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 24, borderWidth: 1, borderColor: LT.lineSoft, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  playerBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: LT.ink, alignItems: 'center', justifyContent: 'center' },
  playerTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: LT.ink },
  playerTrack: { height: 4, borderRadius: 2, backgroundColor: LT.lineSoft, overflow: 'hidden' },
  playerFill: { height: 4, borderRadius: 2, backgroundColor: LT.ink },
  playerSub: { fontFamily: fonts.bodyRegular, fontSize: 12, color: LT.muted },
  slowBtn: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: LT.line, alignItems: 'center', justifyContent: 'center' },
  slowBtnOn: { backgroundColor: LT.ink, borderColor: LT.ink },
  slowText: { fontFamily: fonts.headingBold, fontSize: 13, color: LT.ink },
  dictBlank: { alignItems: 'center', gap: 6 },
  dictDots: { flexDirection: 'row', gap: 5 },
  dictDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E8D6CF' },
  trCard: { backgroundColor: '#FAFAFB', borderRadius: 26, padding: 18, gap: 12 },
  trTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trFace: { width: 36, height: 36, borderRadius: 18, backgroundColor: LT.accentTint },
  trLabel: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 13, color: LT.muted },
  trNative: { fontFamily: fonts.headingBold, fontSize: 24, lineHeight: 31, letterSpacing: -0.5, color: LT.ink },
  trPics: { flexDirection: 'row', gap: 8 },
  trPic: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3E6D3' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quickChip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: LT.line, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  quickText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: LT.ink },
  sayPills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  sayPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: LT.surfaceAlt, maxWidth: 140 },
  sayPillDone: { backgroundColor: LT.goldTint },
  sayPillNow: { backgroundColor: LT.ink },
  sayPillText: { fontFamily: fonts.headingBold, fontSize: 12, color: LT.muted },
  sayMivo: { alignItems: 'center', gap: 10 },
  sayHalo: { width: 100, height: 100, borderRadius: 50, backgroundColor: LT.accentTint, alignItems: 'center', justifyContent: 'center' },
  sayFace: { width: 80, height: 80, borderRadius: 40 },
  sayLine: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: LT.body, textAlign: 'center' },
  listenSlow: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, height: 36, paddingHorizontal: 14, borderWidth: 1, borderColor: LT.line },
  recBars: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 40 },
  recBar: { width: 4, height: 36, borderRadius: 2, backgroundColor: '#FF385C' },
});

