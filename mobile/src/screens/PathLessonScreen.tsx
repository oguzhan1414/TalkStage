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
import { LetterWord } from '../components/path/Letters';
import { WelcomeMivo } from '../components/onboarding/WelcomeMivo';
import { Confetti } from '../components/path/Confetti';
import { ComboToast, MapMoment, MivoCheer, RewardLayer } from '../components/path/LessonStage';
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

// eslint-disable-next-line @typescript-eslint/no-require-imports
const MIVO_FACE = require('../../assets/images/companion/mivo/mivo_face.webp');
/** What each part gives the learner, said on the map moment before it. */
function partGain(e: PathEpisode, part: number): string {
  if (part === 0) {
    const sample = e.words.slice(0, 3).map((w) => w.en).join(', ');
    return t("{{n}} yeni kelime: {{w}}…", { n: e.words.length, w: sample });
  }
  if (part === 1) return t("Bu kalıbı kuracaksın: {{g}}", { g: loc(e.grammar) });
  return t("“{{title}}” hikâyesini okuyup Mivo'yla konuşacaksın.", { title: loc(e.title) });
}
const PART_NAMES = () => [t("Kelimeler"), t("Dil bilgisi"), t("Pratik")];
/** Rough minutes of each part, from the episode's total. */
const partMinutes = (e: PathEpisode) => [2, 2, Math.max(2, e.minutes - 4)];
/** The warm floor the lesson sits on (the same family as the home's cream ground). */
/** Lesson floor: a clean white with a hint of lilac (indigo is the lesson colour; gold is kept for rewards). */
const FLOOR = '#F6F5FD';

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
  const [cheer, setCheer] = useState<{ text: string; key: number } | null>(null);
  const wrongRun = useRef(0);
  const tally = (firstTry: boolean) => {
    score.current.total += 1;
    if (firstTry) score.current.right += 1;
    const n = firstTry ? run + 1 : 0;
    setRun(n);
    if (n === 3 || n === 5 || n === 8 || (n > 8 && n % 5 === 0)) setCombo({ n, key: Date.now() });
    // Mivo pops up now and then: the first right answer, a long run, or two misses in a row.
    wrongRun.current = firstTry ? 0 : wrongRun.current + 1;
    const pick = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];
    if (firstTry && score.current.right === 1) setCheer({ text: t("İlk doğru! Harika başlangıç."), key: Date.now() });
    else if (n === 5 || n === 10) setCheer({ text: pick([t("Durdurulamıyorsun!"), t("Bu iş sende!"), t("Müthiş gidiyorsun!")]), key: Date.now() });
    else if (wrongRun.current === 2) setCheer({ text: pick([t("Olsun, birlikte çözeriz."), t("Yavaş yavaş, acele yok."), t("Hata yapmak öğrenmenin parçası!")]), key: Date.now() });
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
                <Ionicons name={muted ? 'volume-mute' : 'volume-medium'} size={18} color={muted ? colors.textMuted : colors.brand} />
              </Pressable>
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
        </View>
      )}

      {screen === 'cover' ? <CoverScene episode={episode} art={art} partsDone={partsDone} onStart={startPart} /> : null}
      {screen === 'cover' ? null : (
      <KeyboardScroll
        ref={scrollRef}
        bottomOffset={110}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 16) + (screen === 'done' ? 0 : 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <PageIn key={screen} style={styles.page}>
          {screen === 'intro' ? (
            // The part's opening (MapMoment) is drawn over the whole screen below.
            <View style={{ height: 1 }} />
          ) : screen === 'pick' ? (
            <PickStep words={episode.words} tally={tally} report={report} onAnswered={toEnd} onDone={next} />
          ) : screen === 'listen' ? (
            <>
              <FadeIn>
                <StepHead icon="ear" title={t("Dinle ve eşleştir")} sub={t("Sese dokun, dinle ve anlamını bul.")} />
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
                <StepHead icon="git-compare" title={t("Eşleştir")} sub={t("Kelimeyi anlamıyla eşleştir.")} />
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
      )}
      <SheetHost api={sheetApi} bottomInset={insets.bottom} />
      {inLesson ? <RewardLayer /> : null}
      <ComboToast combo={combo} />
      <MivoCheer cheer={cheer} />
      {screen === 'intro' ? (
        <MapMoment
          key={part}
          part={part}
          names={PART_NAMES()}
          minutes={partMinutes(episode)[part]}
          gain={partGain(episode, part)}
          onGo={() => setScreen(phases[part][0])}
        />
      ) : null}
    </SafeAreaView>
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
export function StepHead({ icon, title, sub, art }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; sub?: string; art?: number }) {
  return (
    <View style={styles.stepHead}>
      {/* Mivo's face guides every step and reacts to the answers (the step icon is only an accessibility hint). */}
      <View style={styles.stepMivo} accessibilityLabel={icon}>
        <MivoFace size={56} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        {sub ? <Text style={styles.stepSub}>{sub}</Text> : null}
      </View>
      {art ? (
        <View style={styles.headArtWrap}>
          <Image source={art} style={styles.headArt} resizeMode="cover" />
        </View>
      ) : null}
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
        pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
      ]}
      accessibilityRole="button"
    >
      <Text style={styles.nextText}>{label}</Text>
    </Pressable>
  );
}

/** One answer button: it springs when it is the right one and shakes when it was a wrong pick. */
function Choice({
  label,
  state,
  index,
  pill,
  onPress,
}: {
  label: string;
  state: 'idle' | 'ok' | 'bad' | 'dim';
  index: number;
  pill?: boolean;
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
  return (
    <FadeIn delay={80 + index * 60}>
      <Animated.View style={shake.style}>
        <Animated.View style={pop.style}>
          <Pressable
            onPress={onPress}
            style={[pill ? styles.pill : styles.option, state === 'ok' && styles.optionOk, state === 'bad' && styles.optionBad, state === 'dim' && styles.optionDim]}
            accessibilityRole="button"
          >
            <Text style={[pill ? styles.pillText : styles.optionText, marked && { color: '#FFFFFF' }]}>{label}</Text>
            {marked && !pill ? <Ionicons name={state === 'ok' ? 'checkmark-circle' : 'close-circle'} size={22} color="#FFFFFF" /> : null}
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

/** Shows the current answer panel fixed at the bottom of the screen, above the home indicator. */
function SheetHost({ api, bottomInset }: { api: React.MutableRefObject<SheetApi>; bottomInset: number }) {
  const [node, setNode] = useState<React.ReactNode | null>(null);
  api.current.set = setNode;
  if (!node) return null;
  return (
    <View pointerEvents="box-none" style={[styles.sheetHost, { paddingBottom: Math.max(bottomInset, 12) }]}>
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
  return sheet ? <View style={{ height: 150 }} /> : panel;
}

function FeedbackPanel({ ok, helped, sub, label, onNext, floating }: { ok: boolean; helped?: boolean; sub?: string; label: string; onNext: () => void; floating: boolean }) {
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
    <Wrap style={[styles.feedback, floating && styles.feedbackFloating, tone === 'ok' ? styles.feedbackOk : tone === 'help' ? styles.feedbackHelp : styles.feedbackBad]}>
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
          <Text style={[styles.feedbackTitle, { color: tone === 'ok' ? '#047857' : tone === 'help' ? '#B45309' : '#BE123C' }]}>{praise}</Text>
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

/** Height of the lesson header row (the scene starts under it, so the X stays reachable). */
const HEADER_H = 56;

/**
 * The lesson's opening scene, full screen under the header: the episode on top, Mivo's hello card in the middle
 * (wave, "Hey!", a wink, arms open with "Get Started!"), the three stops and the start button at the bottom. The
 * button rises when he says "Get Started!"; pressing it makes him cheer with confetti, then the map moment comes.
 */
function CoverScene({ episode, art, partsDone, onStart }: { episode: PathEpisode; art?: number; partsDone: number; onStart: (part: number) => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardSize = Math.round(Math.min(width - 110, (height - insets.top - HEADER_H) * 0.42, 340));
  const nextPart = Math.min(partsDone, 2);
  const allDone = partsDone >= 3;
  const names = PART_NAMES();
  const minutes = partMinutes(episode);
  const cta = useRef(new Animated.Value(0)).current;
  const [celebrate, setCelebrate] = useState(0);
  const starting = useRef(false);
  const showButton = () => Animated.spring(cta, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }).start();
  const start = () => {
    if (starting.current) return;
    starting.current = true;
    setCelebrate(Date.now());
    setTimeout(() => onStart(allDone ? 0 : nextPart), 650);
  };

  return (
    <View style={[styles.scene, { paddingBottom: Math.max(insets.bottom, 16) }]}>
      <FadeIn delay={60} style={styles.sceneHead}>
        <View style={styles.sceneKickerRow}>
          {art ? <Image source={art} style={styles.sceneThumb} resizeMode="cover" /> : null}
          <Text style={styles.coverKicker}>{t("Bölüm {{n}}", { n: episode.number })}</Text>
        </View>
        <Text style={styles.sceneTitle} numberOfLines={2}>
          {loc(episode.title)}
        </Text>
        <Text style={styles.coverLine} numberOfLines={1}>
          {loc(episode.grammar)} · {t("~{{n}} dk", { n: episode.minutes })}
        </Text>
      </FadeIn>

      <View style={styles.sceneStage}>
        <WelcomeMivo size={cardSize} pace={0.4} celebrate={celebrate} onReady={showButton} />
      </View>

      <View style={styles.sceneFoot}>
        <FadeIn delay={500}>
          <View style={styles.sceneStops}>
            {[0, 1, 2].map((i) => {
              const done = i < partsDone;
              const now = !allDone && i === nextPart;
              return (
                <View key={i} style={[styles.sceneStop, now && styles.sceneStopNow, done && styles.sceneStopDone]}>
                  <Image source={done || now ? partBadgeImages.gold[i] : partBadgeImages.grey[i]} style={styles.sceneStopImg} resizeMode="contain" />
                  <Text style={[styles.sceneStopName, (done || now) && { color: colors.textHeading }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {names[i]}
                  </Text>
                  <Text style={styles.stopMin}>{done ? t("Tamam") : t("{{n}} dk", { n: minutes[i] })}</Text>
                </View>
              );
            })}
          </View>
        </FadeIn>
        <Animated.View
          style={{
            opacity: cta,
            transform: [{ translateY: cta.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }, { scale: cta.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
          }}
        >
          <NextButton label={allDone ? t("Baştan başla") : partsDone > 0 ? t("Devam et") : t("Hadi başlayalım!")} onPress={start} />
        </Animated.View>
      </View>
      {celebrate ? <Confetti key={celebrate} count={36} /> : null}
    </View>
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
            <Ionicons name="volume-high" size={22} color={colors.brand} />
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
        <Ionicons name="volume-high" size={18} color={colors.brand} />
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
    const others = words.filter((o) => o.en !== w.en);
    const other = others[Math.floor(Math.random() * others.length)];
    return shuffle(other ? [w.en, other.en] : [w.en]);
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
        <StepHead icon="images" title={t("Bu ne?")} sub={t("Resme bak ve doğru kelimeyi seç.")} />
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
      <View style={styles.options}>
        {options.map((o, i) => (
          <Choice
            key={`${idx}-${o}`}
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
    backgroundColor: red.interpolate({ inputRange: [0, 1], outputRange: [now ? '#EEF2FF' : '#FFFFFF', '#FFE4E6'] }),
    borderBottomColor: red.interpolate({ inputRange: [0, 1], outputRange: [now ? colors.brand : filled ? colors.brand : '#CBD5E1', colors.error] }),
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
        <StepHead icon="create" title={t("Kelimeyi yaz")} sub={t("Harflere sırayla dokun.")} />
      </FadeIn>
      <FadeIn key={`t${idx}`} delay={40} from={16} style={styles.typePrompt}>
        {img ? (
          <View style={styles.typeCard}>
            <Image source={img} style={styles.deckImg} resizeMode="cover" />
          </View>
        ) : null}
        <Text style={styles.typeMeaning}>{meaning || w.en}</Text>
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
          <Ionicons name="bulb-outline" size={16} color={colors.brand} />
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
          <Animated.View style={[styles.check, on && styles.checkOn, { transform: [{ scale: tick }] }]}>
            {on ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
          </Animated.View>
          {img ? <Image source={img} style={styles.saveImg} resizeMode="contain" /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.saveEn}>{word.en}</Text>
            {gloss(word.native) ? <Text style={styles.saveNative}>{gloss(word.native)}</Text> : null}
          </View>
          {have ? <Text style={styles.saveHave}>{t("Listende var")}</Text> : null}
          <Pressable onPress={onHear} hitSlop={8} style={styles.saveHear} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-high" size={18} color={colors.brand} />
          </Pressable>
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
        <StepHead icon="bookmark" title={t("Tekrar için kaydet")} sub={t("Bu kelimeler tekrar listene eklensin mi? Bildiklerinin işaretini kaldır.")} />
      </FadeIn>
      <View style={{ gap: 10 }}>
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
          <Ionicons name="time-outline" size={16} color={colors.textMuted} />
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

function TipStep({ episode, onNext }: { episode: PathEpisode; onNext: () => void }) {
  const tip = episode.tip;
  const bob = useLoop(true, 1400, true);
  return (
    <>
      <FadeIn style={styles.mivoRow}>
        <Animated.Image
          source={mivoVoiceImages.note}
          style={[styles.mivoImg, { transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }]}
          resizeMode="contain"
        />
        <View style={[styles.bubble, shadow.card]}>
          <Text style={styles.bubbleKicker}>{t("Mivo'nun notu")}</Text>
          <Text style={styles.bubbleTitle}>{loc(tip.title)}</Text>
        </View>
      </FadeIn>
      <FadeIn delay={150} style={[styles.tipCard, shadow.card]}>
        <BoldText text={tip.highlight} style={styles.tipHighlight} boldStyle={styles.tipMark} />
        <BoldText text={loc(tip.rule)} style={styles.tipRule} boldStyle={{ color: colors.brand }} />
        <View style={styles.examples}>
          {tip.examples.map((ex, i) => (
            <FadeIn key={ex.en} delay={280 + i * 90} style={styles.example}>
              <Text style={styles.exampleEn}>{ex.en}</Text>
              {gloss(ex.native) ? <Text style={styles.exampleNative}>{gloss(ex.native)}</Text> : null}
            </FadeIn>
          ))}
        </View>
        {tip.mistake ? (
          <FadeIn delay={300 + tip.examples.length * 90} style={styles.mistake}>
            <View style={styles.mistakeRow}>
              <View style={[styles.mistakeTag, { backgroundColor: '#FEE2E2' }]}>
                <Ionicons name="close" size={14} color="#DC2626" />
              </View>
              <Text style={[styles.mistakeLine, styles.mistakeWrong]}>{tip.mistake.wrong}</Text>
            </View>
            <View style={styles.mistakeRow}>
              <View style={[styles.mistakeTag, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="checkmark" size={14} color="#16A34A" />
              </View>
              <Text style={[styles.mistakeLine, styles.mistakeRight]}>{tip.mistake.right}</Text>
            </View>
            <BoldText text={loc(tip.mistake.why)} style={styles.mistakeWhy} />
          </FadeIn>
        ) : null}
      </FadeIn>
      <FadeIn delay={420 + tip.examples.length * 90}>
        <NextButton label={t("Anladım")} onPress={onNext} />
      </FadeIn>
    </>
  );
}

const COL_COLORS = ['#4F46E5', '#16A34A', colors.textHeading];

/** The pattern table: example rows column by column, then a row with a gap to fill. */
function TableStep({ table, tally, onAnswered, onDone }: { table: PathTable; tally: (ok: boolean) => void; onAnswered: () => void; onDone: () => void }) {
  const { say: pronounce } = usePathVoice();
  const [picked, setPicked] = useState<string | null>(null);
  const options = useMemo(() => shuffle(table.ask.options), [table]);
  const answer = table.ask.cells[table.ask.col];
  const ok = picked === answer;
  useEffect(() => warmTexts([table.ask.cells.join(' ')]), [table]);
  const pop = usePop(1.15);
  const shake = useShake();
  const align = (c: number, n: number) => (c === 0 ? 'left' : c === n - 1 ? 'right' : 'center') as 'left' | 'center' | 'right';
  const n = table.ask.cells.length;

  const choose = (o: string) => {
    if (picked) return;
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
        <StepHead icon="grid" title={t("Kalıbı tamamla")} sub={t("Satırlara bak, boşluğa hangisi gelir?")} />
      </FadeIn>
      <FadeIn delay={60} style={[styles.tableCard, shadow.card]}>
        {table.rows.map((row, r) => (
          <FadeIn key={r} delay={120 + r * 70} style={styles.tableRow}>
            {row.map((cell, c) => (
              <Text key={c} style={[styles.tableCell, { color: COL_COLORS[Math.min(c, 2)], textAlign: align(c, n) }]}>
                {cell}
              </Text>
            ))}
          </FadeIn>
        ))}
        <FadeIn delay={120 + table.rows.length * 70} style={[styles.tableRow, { borderBottomWidth: 0 }]}>
          {table.ask.cells.map((cell, c) =>
            c === table.ask.col ? (
              <View key={c} style={{ flex: 1, alignItems: c === 0 ? 'flex-start' : c === n - 1 ? 'flex-end' : 'center' }}>
                <Animated.View style={[picked ? (ok ? pop.style : shake.style) : null]}>
                  {picked ? (
                    <Text style={[styles.tableCell, styles.tableAnswer, { color: ok ? '#16A34A' : colors.error, flex: 0 }]}>{answer}</Text>
                  ) : (
                    <View style={styles.tableGap}>
                      <Text style={styles.tableGapText}>…</Text>
                    </View>
                  )}
                </Animated.View>
              </View>
            ) : (
              <Text key={c} style={[styles.tableCell, styles.tableAsk, { color: COL_COLORS[Math.min(c, 2)], textAlign: align(c, n) }]}>
                {cell}
              </Text>
            )
          )}
        </FadeIn>
      </FadeIn>
      {gloss(table.ask.native) ? (
        <FadeIn delay={200 + table.rows.length * 70}>
          <Text style={styles.tableNative}>{gloss(table.ask.native)}</Text>
        </FadeIn>
      ) : null}
      <View style={styles.optionsRow}>
        {options.map((o, i) => (
          <Choice key={o} pill label={o} index={i + table.rows.length} state={!picked ? 'idle' : o === answer ? 'ok' : o === picked ? 'bad' : 'dim'} onPress={() => choose(o)} />
        ))}
      </View>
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
              <Text style={[styles.formulaText, p.role === 'rest' && { color: colors.textBody }]}>{p.label}</Text>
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
      setOrderDone(false);
      wrongOnce.current = false;
    }
  };

  return (
    <>
      <FadeIn>
        <StepHead icon="barbell" title={t("Cümle kur")} sub={t("Alıştırma {{n}}/{{total}}", { n: idx + 1, total: items.length })} />
      </FadeIn>
      {/* Mivo's rule stays in view while building sentences. */}
      <FadeIn delay={30} style={styles.ruleCard}>
        <Image source={mivoHomeImages.fab} style={styles.ruleFace} />
        <View style={{ flex: 1, gap: 8 }}>
          <BoldText text={loc(episode.tip.rule)} style={[styles.ruleText, { flex: 0 }]} boldStyle={{ color: colors.brand }} />
          {item.kind === 'order' && roles ? <Formula key={`fx${idx}`} sentence={item.sentence} roles={roles} /> : null}
        </View>
      </FadeIn>
      {item.kind === 'choose' ? (
        <>
          <FadeIn key={`p${idx}`} delay={40} style={[styles.qCard, shadow.card]}>
            <Text style={styles.qText}>
              {picked !== null ? (
                <>
                  {item.prompt.split('___')[0]}
                  <Text style={{ color: picked === item.answer ? '#16A34A' : colors.brand, textDecorationLine: 'underline' }}>{item.options[item.answer]}</Text>
                  {item.prompt.split('___').slice(1).join('___')}
                </>
              ) : (
                item.prompt
              )}
            </Text>
            {gloss(item.native) ? <Text style={styles.qNative}>{gloss(item.native)}</Text> : null}
          </FadeIn>
          <View style={styles.optionsRow}>
            {item.options.map((o, i) => (
              <Choice
                key={`${idx}-${o}`}
                pill
                label={o}
                index={i}
                state={picked === null ? 'idle' : i === item.answer ? 'ok' : i === picked ? 'bad' : 'dim'}
                onPress={() => {
                  if (picked !== null) return;
                  setPicked(i);
                  const ok = i === item.answer;
                  tally(ok);
                  if (ok) haptics.success();
                  else haptics.warning();
                  onAnswered();
                }}
              />
            ))}
          </View>
          {picked !== null ? (
            <Feedback
              key={`f${idx}`}
              ok={picked === item.answer}
              sub={picked === item.answer ? undefined : t("Doğru cevap: {{a}}", { a: item.options[item.answer] })}
              label={last ? t("Devam") : t("Sıradaki")}
              onNext={next}
            />
          ) : null}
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

const WAVE = [10, 18, 26, 14, 30, 22, 12, 28, 34, 20, 14, 24, 32, 18, 10, 26, 30, 16, 22, 12, 28, 20, 14, 24];

/** Big play card for listening drills. It plays once by itself; tap again for a slower take. */
function AudioCard({ text }: { text: string }) {
  const { say: pronounce } = usePathVoice();
  const slow = useRef(false);
  const pulse = useLoop(true, 900, true);
  useEffect(() => {
    pronounce(text, { rate: 0.9 }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <FadeIn delay={40}>
      <Pressable
        onPress={() => {
          slow.current = !slow.current;
          pronounce(text, { rate: slow.current ? 0.6 : 0.9 }).catch(() => {});
        }}
        style={[styles.audioCard, shadow.card]}
        accessibilityRole="button"
        accessibilityLabel={t("Dinle")}
      >
        <Animated.View style={[styles.audioIcon, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
          <Ionicons name="volume-high" size={28} color="#FFFFFF" />
        </Animated.View>
        <View style={styles.wave}>
          {WAVE.map((h, i) => (
            <View key={i} style={[styles.waveBar, { height: h }]} />
          ))}
        </View>
      </Pressable>
      <Text style={styles.audioHint}>{t("Tekrar dinlemek için dokun, ikinci dokunuş yavaş çalar.")}</Text>
    </FadeIn>
  );
}

/** A piece of Maya's story with a question about it. */
function ReadItem({ lines, question, art, words, tally, onAnswered, onNext }: ItemProps & { lines: PathSentence[]; question: PathQuestion }) {
  const { sayAll } = usePathVoice();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<number | null>(null);
  /** The line being read aloud: its speaker's face talks and the line is lit. */
  const [reading, setReading] = useState<number | null>(null);
  const lessonWords = useMemo(() => new Set(words.map((w) => w.en.toLowerCase())), [words]);
  const readAll = () => sayAll(lines.map((l) => l.en), { onLine: setReading }).catch(() => {});
  // The piece is read aloud as soon as it appears (after the card has faded in); "Dinle" replays it.
  useEffect(() => {
    const id = setTimeout(readAll, 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <FadeIn>
        <StepHead icon="book" title={t("Oku ve yanıtla")} sub={t("Maya'nın hikâyesinden bir parça. Cümleye dokunursan Türkçesini görürsün.")} />
      </FadeIn>
      <FadeIn delay={60} style={[styles.storyCard, shadow.card]}>
        <View style={styles.readHead}>
          {art ? (
            <View style={styles.readArtWrap}>
              <Image source={art} style={styles.readArt} resizeMode="cover" />
            </View>
          ) : null}
          <Pressable onPress={readAll} style={styles.readPlay} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
            <Ionicons name="volume-high" size={18} color={colors.brand} />
            <Text style={styles.readPlayText}>{t("Dinle")}</Text>
          </Pressable>
        </View>
        {lines.map((l, i) => (
          <Pressable
            key={i}
            onPress={() => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set(s).add(i)))}
            style={[styles.readLine, l.speaker && styles.readLineSpoken, reading === i && { backgroundColor: `${castOf(l.speaker ?? '').color}14` }]}
            accessibilityRole="button"
          >
            {l.speaker ? <SpeakerAvatar speaker={l.speaker} talking={reading === i} /> : null}
            <View style={{ flex: 1 }}>
            {l.speaker ? <Text style={[styles.speaker, { color: castOf(l.speaker).color }]}>{l.speaker}</Text> : null}
            <Text style={styles.sentenceText}>
              {l.en.split(/(\s+)/).map((part, k) =>
                lessonWords.has(bare(part)) ? (
                  <Text key={k} style={styles.newWord}>
                    {part}
                  </Text>
                ) : (
                  part
                )
              )}
            </Text>
            {open.has(i) && gloss(l.native) ? <Text style={styles.sentenceNative}>{gloss(l.native)}</Text> : null}
            </View>
          </Pressable>
        ))}
      </FadeIn>
      <FadeIn delay={140} style={[styles.qCard, shadow.card]}>
        <Text style={styles.qText}>{question.q}</Text>
        {gloss(question.native) ? <Text style={styles.qNative}>{gloss(question.native)}</Text> : null}
      </FadeIn>
      <View style={styles.options}>
        {question.options.map((o, i) => (
          <Choice
            key={o}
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
        <StepHead icon="ear" title={t("Ne duydun?")} sub={t("Dinle ve eksik kelimeyi yaz.")} art={art} />
      </FadeIn>
      <AudioCard text={sentence} />
      <PicStrip words={hint} label={t("İpucu")} />
      <FadeIn delay={100} style={[styles.dictCard, shadow.card]}>
        {words.map((w, i) =>
          i !== hide ? (
            <Text key={i} style={styles.dictWord}>
              {w}
            </Text>
          ) : ok === null ? (
            <TextInput
              key={i}
              value={value}
              onChangeText={setValue}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              onSubmitEditing={() => value.trim() && check()}
              style={[styles.dictInput, { minWidth: Math.max(70, bare(target).length * 16) }]}
              placeholder="…"
              placeholderTextColor="#94A3B8"
            />
          ) : (
            <Text key={i} style={[styles.dictWord, styles.dictAnswer, { color: ok ? '#16A34A' : colors.error }]}>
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
        <StepHead icon="ear" title={t("Ne duydun?")} sub={t("Dinle ve kelimeleri duyduğun sırayla diz.")} art={art} />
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
function TranslateItem({ sentence, native, art, words, tally, onAnswered, onNext }: ItemProps & { sentence: string; native: Loc }) {
  const { say: pronounce } = usePathVoice();
  const pics = useMemo(() => lessonWordsIn(sentence, words), [sentence, words]);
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
        <StepHead icon="language" title={t("Çevir")} sub={t("Bu cümleyi İngilizce yaz.")} art={art} />
      </FadeIn>
      <FadeIn delay={40} style={[styles.qCard, shadow.card]}>
        <Text style={styles.qText}>{gloss(native)}</Text>
      </FadeIn>
      <PicStrip words={pics} />
      <FadeIn delay={90}>
        <TextInput
          value={value}
          onChangeText={setValue}
          editable={ok === null}
          multiline
          autoCapitalize="sentences"
          autoCorrect={false}
          spellCheck={false}
          placeholder={t("İngilizcesini yaz…")}
          placeholderTextColor="#94A3B8"
          style={[styles.translateInput, ok !== null && { borderColor: ok ? '#86EFAC' : '#FDA4AF' }]}
        />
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
        <StepHead icon="git-compare" title={t("Eşleştir")} sub={t("Her cümleyi anlamıyla eşleştir.")} art={art} />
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
      <FadeIn style={styles.mivoRow}>
        <Image source={mivoVoiceImages.speak} style={styles.mivoImg} resizeMode="contain" />
        <View style={[styles.bubble, shadow.card]}>
          <Text style={styles.bubbleKicker}>{t("Mivo'ya söyle")}</Text>
          <Text style={styles.bubbleTitle}>{whole ? t("Şimdi hepsini birden söyle!") : t("Benden sonra tekrar et.")}</Text>
        </View>
      </FadeIn>
      <View style={styles.sayDots}>
        {items.map((_, i) => (
          <View key={i} style={[styles.sayDot, i < idx && styles.sayDotDone, i === idx && styles.sayDotNow]} />
        ))}
      </View>
      <FadeIn key={`m${idx}`} from={10} style={[styles.sayCard, shadow.card]}>
        <Text style={[styles.sayText, !whole && styles.sayWordBig, result === true && styles.sayHit, result === false && styles.sayMiss]}>{item}</Text>
        <Pressable
          onPress={() => pronounce(item, { rate: 0.7 }).catch(() => {})}
          disabled={recorder.isRecording || checking}
          style={[styles.listen, (recorder.isRecording || checking) && { opacity: 0.4 }]}
          accessibilityRole="button"
        >
          <Ionicons name="volume-high" size={18} color={colors.brand} />
          <Text style={styles.listenText}>{t("Dinle")}</Text>
        </Pressable>
      </FadeIn>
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
            <CelebrationHero celebration={celebration} size={Math.min(300, width - 48, height * 0.38)} />
            {/* the letters drop in and spell a cheer, then hop together */}
            <LetterWord word={part === 1 ? 'GOOD!' : 'GREAT!'} height={Math.min(64, Math.floor((width - 56) / 6))} delay={copyStart - 200} />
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
          <Ionicons name="share-social" size={19} color={colors.textHeading} />
        </Pressable>
        <Pressable onPress={finish} style={styles.doneTopBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Yola dön")}>
          <Ionicons name="close" size={22} color={colors.textHeading} />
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
    backgroundColor: '#EEF2FF',
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  talkFace: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF' },
  talkTitle: { fontFamily: fonts.headingBold, fontSize: 15.5, color: '#1E1B4B' },
  talkSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 17, color: '#4338CA', marginTop: 1 },
  talkMic: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: FLOOR },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: spacing.md, paddingTop: 6, paddingBottom: 10, minHeight: 50 },
  bar: { flex: 1, height: 12, borderRadius: 6, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: '#FBBF24' },
  muteBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E7E4F6' },
  sheetHost: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },

  page: { gap: 16 },
  formula: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 6 },
  formulaItem: { flexDirection: 'row', alignItems: 'center' },
  formulaPlus: { fontFamily: fonts.headingBold, fontSize: 15, color: colors.textHeading, marginHorizontal: 6 },
  formulaChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  formulaChipRest: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E2E8F0' },
  formulaText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },
  body: { paddingHorizontal: spacing.md, paddingTop: 6, gap: 16 },
  note: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: colors.textMuted, textAlign: 'center' },
  noteOk: { color: '#15803D', fontFamily: fonts.headingBold },
  noteBad: { color: '#B45309' },
  heardText: { fontFamily: fonts.bodyRegular, fontSize: 13, color: colors.textMuted, textAlign: 'center', fontStyle: 'italic' },
  skip: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted, textAlign: 'center', textDecorationLine: 'underline' },

  hero: { marginHorizontal: -spacing.md, marginTop: -6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  heroClip: { width: '100%', height: '100%', overflow: 'hidden' },
  heroFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  coverFallback: { alignItems: 'center', justifyContent: 'flex-end' },
  coverText: { alignItems: 'center', marginTop: -28 },
  coverHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 4 },
  coverThumb: { width: 64, height: 64, borderRadius: 18, borderWidth: 3, borderColor: '#FFFFFF' },
  scene: { flex: 1, backgroundColor: FLOOR, paddingHorizontal: spacing.md, justifyContent: 'space-between' },
  sceneHead: { alignItems: 'center', paddingTop: 4, gap: 2 },
  sceneKickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sceneThumb: { width: 30, height: 30, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF' },
  sceneTitle: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34, color: colors.textHeading, textAlign: 'center', marginTop: 2 },
  sceneStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sceneFoot: { gap: 14 },
  sceneStops: { flexDirection: 'row', gap: 8 },
  sceneStop: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E7E4F6' },
  sceneStopNow: { borderColor: '#A5B4FC', backgroundColor: '#F5F3FF' },
  sceneStopDone: { borderColor: '#C4B5FD' },
  sceneStopImg: { width: 34, height: 34, marginBottom: 2 },
  sceneStopName: { fontFamily: fonts.headingBold, fontSize: 13.5, color: colors.textMuted, textAlign: 'center' },
  coverKicker: { fontFamily: fonts.headingBold, fontSize: 12.5, letterSpacing: 1.2, color: colors.brand, textTransform: 'uppercase' },
  coverTitle: { fontFamily: fonts.headingBold, fontSize: 30, lineHeight: 36, color: colors.textHeading, textAlign: 'center', marginTop: 4 },
  greet: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  greetFace: { width: 52, height: 52 },
  greetBubble: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1.5, borderColor: '#E7E4F6' },
  greetTail: { position: 'absolute', left: -7, top: 20, width: 12, height: 12, backgroundColor: '#FFFFFF', borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#E7E4F6', transform: [{ rotate: '45deg' }] },
  greetText: { fontFamily: fonts.bodyMedium, fontSize: 14.5, lineHeight: 20, color: '#2E2A55' },
  coverLine: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  stops: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  stopsLine: { position: 'absolute', top: 29, left: '16%', right: '16%', height: 3, borderRadius: 2, backgroundColor: '#E4E1F5' },
  stop: { flex: 1, alignItems: 'center', gap: 2 },
  stopBadge: { width: 60, height: 60, borderRadius: 30, backgroundColor: FLOOR, alignItems: 'center', justifyContent: 'center' },
  stopBadgeNow: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#A5B4FC' },
  stopImg: { width: 50, height: 50 },
  stopName: { fontFamily: fonts.headingBold, fontSize: 13.5, color: colors.textMuted, marginTop: 2 },
  stopMin: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted },
  intro: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  introBadge: { width: 96, height: 96 },
  introKicker: { fontFamily: fonts.headingBold, fontSize: 12.5, letterSpacing: 1.1, color: colors.brand, textTransform: 'uppercase' },
  introTitle: { fontFamily: fonts.headingBold, fontSize: 30, color: colors.textHeading, textAlign: 'center', marginTop: 6 },
  introLine: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 23, color: colors.textMuted, textAlign: 'center', marginTop: 6, paddingHorizontal: 12 },

  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  stepMivo: { width: 56, height: 56, marginVertical: -6 },
  stepTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.textHeading },
  stepSub: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 1 },

  next: {
    backgroundColor: colors.brand,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#3730A3',
    marginTop: 4,
    overflow: 'hidden',
  },
  nextOk: { backgroundColor: '#16A34A', borderBottomColor: '#15803D' },
  nextBad: { backgroundColor: '#E11D48', borderBottomColor: '#9F1239' },
  nextOff: { opacity: 0.5 },
  nextText: { fontFamily: fonts.headingBold, fontSize: 17, color: '#FFFFFF' },

  feedback: { borderRadius: 22, padding: 14, gap: 10, borderWidth: 2 },
  // The answer panel risen over the bottom of the screen: a card with a soft shadow above it.
  feedbackFloating: { borderRadius: 26, padding: 16, gap: 12, shadowColor: '#1E1B4B', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 10 },
  feedbackOk: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  feedbackBad: { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' },
  feedbackHelp: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  feedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  feedbackIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  feedbackIconOk: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.success, overflow: 'hidden' },
  feedbackTitle: { fontFamily: fonts.headingBold, fontSize: 18 },
  feedbackSub: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textBody, marginTop: 1 },

  pickPic: {
    alignSelf: 'center',
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickMeaning: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.textHeading, textAlign: 'center', padding: 16 },
  deckImg: { width: '100%', height: '100%' },
  cardBack: { alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%' },
  cardBackImg: { width: 92, height: 92, borderRadius: 22, marginBottom: 4 },
  cardBackWord: { fontFamily: fonts.headingBold, fontSize: 36, color: colors.textHeading, textAlign: 'center' },
  cardBackMeaning: { fontFamily: fonts.bodyMedium, fontSize: 18, color: colors.textBody, textAlign: 'center' },
  cardBackPlay: { marginTop: 6, width: 38, height: 38, borderRadius: 19, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },

  headArtWrap: { width: 48, height: 48, borderRadius: 24, padding: 2, backgroundColor: '#EEF2FF' },
  headArt: { width: 44, height: 44, borderRadius: 22 },
  picStrip: { alignItems: 'center', gap: 6 },
  picStripLabel: { fontFamily: fonts.headingBold, fontSize: 12, color: colors.textMuted, letterSpacing: 0.6, textTransform: 'uppercase' },
  picStripRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  picStripItem: { width: 84, height: 84, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#EEF2FF', overflow: 'hidden' },
  picStripImg: { width: '100%', height: '100%' },

  learnWord: { fontFamily: fonts.headingBold, fontSize: 34, color: colors.textHeading, textAlign: 'center' },
  learnMeaning: { fontFamily: fonts.bodyMedium, fontSize: 17, color: colors.textMuted, textAlign: 'center', marginTop: 2 },
  learnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  learnPlay: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  learnDots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  learnDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E2E8F0' },
  learnDotOn: { width: 22, backgroundColor: colors.brand },
  learnDotDone: { backgroundColor: '#A5B4FC' },

  typePrompt: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 4 },
  typeCard: { width: 132, height: 132, borderRadius: 24, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 2, borderBottomWidth: 5, borderColor: '#E2E8F0' },
  typeMeaning: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.textHeading },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  slot: { width: 34, height: 44, borderRadius: 10, borderBottomWidth: 3, borderBottomColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  slotFilled: { borderBottomColor: colors.brand },
  slotSolved: { borderBottomColor: '#22C55E', backgroundColor: '#F0FDF4' },
  slotGap: { width: 14, height: 44, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontFamily: fonts.headingBold, fontSize: 24, color: colors.textHeading },
  helpBtn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF2FF', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  helpText: { fontFamily: fonts.headingBold, fontSize: 14.5, color: colors.brand },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingVertical: 6 },
  tile: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { fontFamily: fonts.headingBold, color: colors.textHeading },
  slotNow: { borderBottomColor: colors.brand, backgroundColor: '#EEF2FF' },

  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 2, borderColor: '#E2E8F0' },
  saveRowOn: { borderColor: '#C7D2FE', backgroundColor: '#F5F7FF' },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  saveImg: { width: 38, height: 38 },
  saveEn: { fontFamily: fonts.headingBold, fontSize: 17, color: colors.textHeading },
  saveNative: { fontFamily: fonts.bodyRegular, fontSize: 13.5, color: colors.textMuted },
  saveHave: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted },
  saveHear: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  saveWhy: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 6 },
  saveWhyText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  savedBadge: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.success, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12, marginTop: 4 },
  savedBadgeText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },

  mivoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  mivoImg: { width: 90, height: 90 },
  bubble: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 20, borderBottomLeftRadius: 4, padding: 14, borderWidth: 1, borderColor: '#EEF2FF' },
  bubbleKicker: { fontFamily: fonts.headingBold, fontSize: 11.5, letterSpacing: 0.5, color: colors.brand, textTransform: 'uppercase' },
  bubbleTitle: { fontFamily: fonts.headingBold, fontSize: 17, lineHeight: 23, color: colors.textHeading, marginTop: 2 },
  tipCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 12, borderWidth: 1, borderColor: '#EEF2FF' },
  tipHighlight: { fontFamily: fonts.bodyMedium, fontSize: 18, lineHeight: 26, color: colors.textHeading, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12 },
  tipMark: { color: colors.brand, backgroundColor: '#E0E7FF' },
  tipRule: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 22, color: colors.textBody },
  examples: { gap: 8 },
  example: { borderLeftWidth: 3, borderLeftColor: '#C7D2FE', paddingLeft: 10 },
  exampleEn: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: colors.textHeading },
  exampleNative: { fontFamily: fonts.bodyRegular, fontSize: 13, color: colors.textMuted },
  mistake: { backgroundColor: '#FFF7ED', borderRadius: 14, padding: 12, gap: 8 },
  mistakeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mistakeTag: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  mistakeLine: { flex: 1, fontFamily: fonts.headingBold, fontSize: 15 },
  mistakeWrong: { color: '#DC2626', textDecorationLine: 'line-through' },
  mistakeRight: { color: '#16A34A' },
  mistakeWhy: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 19, color: '#9A3412' },

  tableCard: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 6, borderWidth: 2, borderColor: '#E2E8F0' },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  tableCell: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 18 },
  tableAsk: { fontFamily: fonts.headingBold },
  tableAnswer: { fontFamily: fonts.headingBold, fontSize: 19 },
  tableGap: { minWidth: 64, height: 34, borderRadius: 10, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  tableGapText: { fontFamily: fonts.headingBold, fontSize: 18, color: '#FFFFFF', marginTop: -6 },
  tableNative: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textMuted, textAlign: 'center' },

  ruleCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 2, borderColor: '#EEF2FF' },
  ruleFace: { width: 34, height: 34, borderRadius: 17 },
  ruleText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: colors.textBody },

  storyCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, gap: 4, borderWidth: 1, borderColor: '#EEF2FF' },
  sentence: { paddingVertical: 8, paddingRight: 30, paddingLeft: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', borderLeftWidth: 3, borderLeftColor: 'transparent' },
  sentenceNow: { borderLeftColor: colors.brand, backgroundColor: '#F8FAFF' },
  readLineSpoken: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  speaker: { fontFamily: fonts.headingBold, fontSize: 11.5, color: colors.brand, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  sentenceText: { fontFamily: fonts.bodyMedium, fontSize: 17, lineHeight: 26, color: colors.textHeading },
  newWord: { color: colors.brand, textDecorationLine: 'underline', fontFamily: fonts.headingBold },
  sentenceNative: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 4 },
  replay: { position: 'absolute', right: 0, top: 10 },
  wordTip: { backgroundColor: colors.textHeading, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  wordTipText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },

  qCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 6, borderWidth: 1.5, borderColor: '#E7E4F6' },
  qText: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 27, color: colors.textHeading },
  qNative: { fontFamily: fonts.bodyRegular, fontSize: 14, color: colors.textMuted },
  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#E7E4F6',
    borderBottomColor: '#D4D0EC',
  },
  optionOk: { backgroundColor: '#22C55E', borderColor: '#16A34A', borderBottomColor: '#15803D' },
  optionBad: { backgroundColor: '#F43F5E', borderColor: '#E11D48', borderBottomColor: '#BE123C' },
  optionDim: { opacity: 0.45 },
  optionText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 16, color: colors.textHeading },
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  pill: { minWidth: 100, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 20, borderWidth: 2, borderBottomWidth: 5, borderColor: '#E7E4F6', borderBottomColor: '#D4D0EC' },
  pillText: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.textHeading },

  sayCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, gap: 14, alignItems: 'center', borderWidth: 1.5, borderColor: '#E7E4F6' },
  sayCount: { fontFamily: fonts.headingBold, fontSize: 11.5, letterSpacing: 0.5, color: colors.textMuted, textTransform: 'uppercase' },
  sayText: { fontFamily: fonts.headingBold, fontSize: 22, lineHeight: 30, color: colors.textHeading, textAlign: 'center' },
  sayHit: { color: '#16A34A' },
  sayMiss: { color: '#DC2626' },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF2FF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  listenText: { fontFamily: fonts.headingBold, fontSize: 14, color: colors.brand },
  micWrap: { width: 130, height: 130, alignItems: 'center', justifyContent: 'center' },
  micRing: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: colors.error },
  mic: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#3730A3',
  },
  micRec: { backgroundColor: colors.error, borderBottomColor: '#9F1239' },

  done: { alignItems: 'center', gap: 11, paddingTop: 4 },
  doneTitle: { fontFamily: fonts.headingBold, fontSize: 28, color: colors.textHeading, textAlign: 'center' },
  doneSub: { fontFamily: fonts.bodyMedium, fontSize: 14.5, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  doneTop: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneTopChips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doneTopBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#EDE7DD' },
  bigCard: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1.5, borderColor: '#EDE7DD' },
  bigKicker: { fontFamily: fonts.headingBold, fontSize: 11.5, letterSpacing: 1.2, color: '#C9533A' },
  bigTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.textHeading, marginTop: 1 },
  bigTrack: { height: 10, borderRadius: 5, backgroundColor: '#F1EDE6', overflow: 'hidden', marginTop: 8 },
  bigFill: { height: '100%', borderRadius: 5, backgroundColor: '#F4C152' },
  streakCard: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  streakNum: { fontFamily: fonts.headingBold, fontSize: 30, lineHeight: 36, color: '#C2410C' },
  streakUnit: { fontFamily: fonts.headingBold, fontSize: 17, color: '#C2410C' },
  streakSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#9A3412', marginTop: 1 },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  doneChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E2E8F0' },
  doneChipText: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.textHeading },
  badgeSmall: { width: 66, height: 66 },
  badgeMid: { width: 84, height: 84 },
  badgeBig: { width: 104, height: 104 },
  doneStats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  doneStat: { minWidth: 100, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 2, borderColor: '#E2E8F0' },
  doneStatNum: { fontFamily: fonts.headingBold, fontSize: 22, color: colors.textHeading },
  shareBtn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 6 },
  shareText: { fontFamily: fonts.headingBold, fontSize: 14, color: colors.brand },
  doneStatLabel: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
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
  celebrationTitle: { fontFamily: fonts.headingBold, fontSize: 34, color: '#22163B', textAlign: 'center' },
  celebrationSub: { fontFamily: fonts.bodyMedium, fontSize: 16, color: '#664B52', textAlign: 'center' },
  celebrationNote: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F0FDF4', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
  },
  celebrationNoteText: { flexShrink: 1, fontFamily: fonts.headingSemiBold, fontSize: 13.5, color: '#15803D' },
  celebrationActions: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 4 },
  celebrationLater: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  celebrationLaterText: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: '#664B52', textAlign: 'center' },
  audioCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, borderWidth: 1, borderColor: '#EEF2FF' },
  audioIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: '#3730A3' },
  wave: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40 },
  waveBar: { width: 3, borderRadius: 2, backgroundColor: '#C7D2FE' },
  audioHint: { fontFamily: fonts.bodyRegular, fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 6 },
  readHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  readArtWrap: { width: 72, height: 72, borderRadius: 36, padding: 3, backgroundColor: '#EEF2FF' },
  readArt: { width: 66, height: 66, borderRadius: 33 },
  readPlay: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF2FF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  readPlayText: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.brand },
  readLine: { paddingVertical: 6, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: 12 },
  dictCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#EEF2FF' },
  dictWord: { fontFamily: fonts.bodyMedium, fontSize: 20, color: colors.textHeading },
  dictAnswer: { fontFamily: fonts.headingBold, textDecorationLine: 'underline' },
  dictInput: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.brand, borderBottomWidth: 2, borderBottomColor: colors.brand, paddingVertical: 2, paddingHorizontal: 4 },
  translateInput: {
    minHeight: 120,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    padding: 16,
    fontFamily: fonts.bodyMedium,
    fontSize: 18,
    color: colors.textHeading,
    textAlignVertical: 'top',
  },
  sayDots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  sayDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E2E8F0' },
  sayDotDone: { backgroundColor: '#22C55E' },
  sayDotNow: { backgroundColor: colors.brand, transform: [{ scale: 1.3 }] },
  sayWordBig: { fontSize: 38, lineHeight: 46 },
});

