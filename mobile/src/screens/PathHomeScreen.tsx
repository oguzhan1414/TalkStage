import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { mivoHomeImages, mivoVoiceImages } from '../assets/images';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import LottieView from 'lottie-react-native';
import { lottieAnims } from '../assets/lottie';
import { FadeIn } from '../components/path/anim';
import { LetterNode, LetterSheet, letterFor, type LetterContent } from '../components/path/UnitLetter';
import { BUDDY_H, BUDDY_W, MivoBuddy, type BuddyMood } from '../components/path/MivoBuddy';
import { PathRewardStar, PathStarAward, STAR_STAGGER } from '../components/path/PathRewardStar';
import { StoryIntroSheet } from '../components/path/StoryIntroSheet';
import { flatSteps, loc, PATH_LEVELS, pathLevel, stepTitle, stepType, type FlatStep, type PathStep } from '../data/path';
import { t } from '../i18n';
import { api } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { haptics } from '../lib/haptics';
import { askForNotificationsOnce, onReminderTap, scheduleSmartNotifications } from '../lib/notifications';
import { stepArt } from '../lib/pathArt';
import { usePathLevel } from '../lib/pathLevel';
import { preloadStep } from '../lib/pathPreload';
import { currentStep, isDone, isPassed, skipStep, starsOf, usePathProgress, type PathProgress } from '../lib/pathProgress';
import { isProUser } from '../lib/revenuecat';
import { playSfx, preloadSfx } from '../lib/sfx';
import { onOpenNextStepRequest, requestOpenNextStep, takeOpenNextStepRequest, updateHomeWidget } from '../widget/homeWidget';
import { localDay } from '../widget/widgetData';
import type { MainTabScreenProps } from '../navigation/types';
import { fonts } from '../theme/tokens';
import type { ProfileOut, ProgressOut } from '../types/api';

/** The Today look: grey floor, white cards, ink text, one black button; gold only for stars, coral only for the streak. */
const C = {
  floor: '#F5F5F7',
  card: '#FFFFFF',
  ink: '#111111',
  muted: '#6B6B6B',
  line: '#E2E2E6',
  dots: '#D4D4D8',
  gold: '#F5A300',
  goldTint: '#FFF4D6',
  coral: '#FF385C',
  art: '#ECEEF2',
};
const NODE = 140;
const NODE_NOW = 164;
/** Room around the picture for the three-part ring (one arc per part). */
const RING_PAD = 10;
const CARD_STAR = 32;
const CARD_STAR_SLOT = 44;
/** A little colour per step type: the picture's edge and backing, and the soft glow behind the open step. */
const TINT: Record<'reading' | 'vocab' | 'scene', { edge: string; bg: string }> = {
  reading: { edge: '#FFD3C4', bg: '#FFF0EA' },
  vocab: { edge: '#BDEBD5', bg: '#EAF9F2' },
  scene: { edge: '#D8CEFF', bg: '#F2EFFF' },
};
const LINK_H = 36;
/** Left, middle, right: the road zigzags through these thirds of the screen. */
const COLUMNS = [0.5, 0.3, 0.5, 0.7];
const PART_NAMES = () => [t("Kelimeler"), t("Dil bilgisi"), t("Pratik")];
const todayKey = () => localDay();
const LETTERS_KEY = 'spekvia.letters.read';
type StarAward = { id: string; key: number; from: number; to: number };

/**
 * Today: the level's road. A fixed head (the unit, its steps and stars), then the level's steps as a vertical,
 * zigzagging road of round pictures with three stars under each (one per part). The next step is bigger, ringed in
 * black, and opens a card under it: its three parts as a starred stepper and one black button. Tapping a finished
 * step moves the card there (to repeat it); locked steps stay grey.
 */
export function PathHomeScreen({ navigation, route }: MainTabScreenProps<'Home'>) {
  const { transitionTo } = useMivoTransition();
  const { width: winW } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** The tab bar floats this high; the step card sits right above it. */
  const barTop = Math.max(insets.bottom, 16) + 56;
  const reducedMotion = useReducedMotion();
  const { progress, reload } = usePathProgress();

  const { data: profile } = useQuery({ queryKey: ['me'], queryFn: () => api.get<ProfileOut>('/me') });
  const { data: practice } = useQuery({ queryKey: ['progress'], queryFn: () => api.get<ProgressOut[]>('/progress') });
  const { data: isPro } = useQuery({ queryKey: ['isProUser'], queryFn: isProUser, staleTime: 60_000 });
  // The level is picked in the profile for now (lib/pathLevel.ts).
  const [levelId, setLevelId] = usePathLevel();
  const queryClient = useQueryClient();
  const level = pathLevel(levelId);
  const steps = useMemo(() => flatSteps(level), [level]);
  const current = progress ? currentStep(level, progress) : steps[0];
  /** The step whose card is open: the next step, or a finished one the learner tapped. */
  const [selected, setSelected] = useState(current.index);
  /** Mivo's letters already read (one per finished unit), kept on this phone. */
  const [readLetters, setReadLetters] = useState<Set<string>>(new Set());
  const [letter, setLetter] = useState<LetterContent | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(LETTERS_KEY)
      .then((raw) => raw && setReadLetters(new Set(JSON.parse(raw) as string[])))
      .catch(() => {});
  }, []);
  const markLetterRead = (unitId: string) => {
    setReadLetters((prev) => {
      if (prev.has(unitId)) return prev;
      const next = new Set(prev).add(unitId);
      void AsyncStorage.setItem(LETTERS_KEY, JSON.stringify([...next]));
      return next;
    });
  };
  /** The step card above the tab bar is open only when asked for (a tap on a step or on the small pill). */
  const [cardOpen, setCardOpen] = useState(false);
  /** Mivo stands beside this step (the next one); he walks on when the road moves on. */
  const [buddyAt, setBuddyAt] = useState(current.index);
  const [buddyMood, setBuddyMood] = useState<BuddyMood>('idle');
  const [buddyLine, setBuddyLine] = useState<string | null>(null);
  const buddyTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const buddyMoment = (mood: BuddyMood, line: string | null, ms: number) => {
    buddyTimers.current.forEach(clearTimeout);
    setBuddyMood(mood);
    setBuddyLine(line);
    buddyTimers.current = [setTimeout(() => setBuddyMood('idle'), ms), setTimeout(() => setBuddyLine(null), ms + 900)];
  };
  useEffect(() => () => buddyTimers.current.forEach(clearTimeout), []);
  const focused = steps[selected] ?? current;
  useEffect(() => {
    const id = setTimeout(() => preloadStep(focused), 400);
    return () => clearTimeout(id);
  }, [focused]);

  // Scroll so the open card sits in view.
  const scrollRef = useRef<ScrollView>(null);
  const nodeY = useRef<Record<number, number>>({});
  /** Where each step's picture starts inside its row (under the dotted link or the unit line). */
  const nodeOff = useRef<Record<number, number>>({});
  // Re-render once after layout changes (the open card moves the rows), so Mivo finds his step again.
  const [, setLayoutTick] = useState(0);
  const tickQueued = useRef(false);
  const layoutChanged = () => {
    if (tickQueued.current) return;
    tickQueued.current = true;
    requestAnimationFrame(() => {
      tickQueued.current = false;
      setLayoutTick((n) => n + 1);
    });
  };
  /** A scroll asked for before the step was laid out: done once it is. */
  const pendingScroll = useRef<number | null>(null);
  const resumeStepId = route.params?.resumeStepId;
  const scrollToStep = (i: number, animated: boolean) => {
    const y = nodeY.current[i];
    if (y == null) {
      pendingScroll.current = i;
      return;
    }
    pendingScroll.current = null;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated });
  };

  // Show new stars in the open card before moving on to the next step.
  const prevProgress = useRef<PathProgress | null>(null);
  const prevCurrentStepId = useRef<string | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [celebrate, setCelebrate] = useState<StarAward | null>(null);
  const cancelAdvance = useCallback(() => {
    if (advanceTimer.current !== null) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
  }, []);
  useEffect(() => {
    preloadSfx();
    return cancelAdvance;
  }, [cancelAdvance]);
  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(null), 1150);
    return () => clearTimeout(timer);
  }, [celebrate]);
  useEffect(() => {
    if (!progress) return;
    const prev = prevProgress.current;
    const sameCurrentStep = prevCurrentStepId.current === current.step.id;
    prevProgress.current = progress;
    prevCurrentStepId.current = current.step.id;
    const open = (i: number, animated: boolean) => {
      setSelected(i);
      setBuddyAt(i);
      requestAnimationFrame(() => scrollToStep(i, animated));
    };
    const award = (id: string) => {
      const from = prev ? Math.min(3, starsOf(prev, id)) : 0;
      const to = Math.min(3, starsOf(progress, id));
      if (!prev || from >= to) return;
      if (reducedMotion) playSfx('star');
      else setCelebrate({ id, from, to, key: Date.now() });
      buddyMoment('cheer', t("Süper! Yeni yıldızlar geldi!"), 1700);
    };
    if (resumeStepId) {
      const resume = steps.find(({ step }) => step.id === resumeStepId && step.kind === 'reading');
      if (resume && starsOf(progress, resumeStepId) === 2) {
        cancelAdvance();
        open(resume.index, false);
        award(resumeStepId);
        navigation.setParams({ resumeStepId: undefined });
        return;
      }
    }
    if (prev === progress && sameCurrentStep) return;
    let changed: FlatStep | undefined;
    if (prev) {
      for (const f of steps) {
        const id = f.step.id;
        if (starsOf(progress, id) > starsOf(prev, id) || (isPassed(progress, id) && !isPassed(prev, id) && !progress.skipped[id])) changed = f;
      }
    }
    if (!prev || !changed) {
      if (sameCurrentStep && advanceTimer.current !== null) return;
      if (sameCurrentStep && focused.step.kind === 'reading' && focused.index < current.index && starsOf(progress, focused.step.id) === 2) return;
      cancelAdvance();
      open(current.index, false);
      return;
    }
    cancelAdvance();
    open(changed.index, false);
    award(changed.step.id);
    if (current.index > changed.index) {
      const newlyOpen = currentStep(level, prev).index <= changed.index;
      advanceTimer.current = setTimeout(() => {
        advanceTimer.current = null;
        open(current.index, !reducedMotion);
        if (newlyOpen) {
          playSfx('unlock');
          haptics.success();
        }
      }, 1800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, current.step.id, resumeStepId]);

  const target = profile?.daily_target_minutes ?? 10;
  const todayMinutes = practice?.find((p) => p.practice_date === todayKey())?.minutes_practiced ?? 0;
  const goalDone = todayMinutes >= target;
  const streakAtRisk = !!profile?.streak_count && todayMinutes === 0 && new Date().getHours() >= 18;

  // The level's cast and story, once per level on this phone (and from the unit title).
  const [introOpen, setIntroOpen] = useState(false);
  useEffect(() => {
    if (!progress) return;
    const key = `spekvia.intro.${level.id}`;
    let alive = true;
    AsyncStorage.getItem(key)
      .then((seen) => {
        if (!alive || seen) return;
        setIntroOpen(true);
        void AsyncStorage.setItem(key, '1');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [level.id, !!progress]);

  // The whole level passed: offer the next one (path and profile level move together, so Mivo talks at the new level).
  const levelDone = !!progress && steps.every((f) => isPassed(progress, f.step.id));
  const nextLevel = PATH_LEVELS[PATH_LEVELS.findIndex((l) => l.id === level.id) + 1];
  const goNextLevel = () => {
    if (!nextLevel) return;
    trackEvent('level_advanced', { from: level.id, to: nextLevel.id });
    haptics.success();
    setLevelId(nextLevel.id);
    api
      .patch<ProfileOut>('/me', { cefr_level: nextLevel.id })
      .then((updated) => queryClient.setQueryData(['me'], updated))
      .catch(() => {});
  };

  // Android home-screen widget: the streak and whether today is done (labels stored translated: the widget has no i18n).
  useEffect(() => {
    if (!profile || !practice) return;
    void updateHomeWidget({
      streak: profile.streak_count ?? 0,
      todayDone: todayMinutes > 0,
      savedOn: todayKey(),
      streakLabel: t("gün serisi"),
      startLabel: t("Seriyi başlat"),
      doneLabel: t("Bugün ✓"),
      promptLabel: t("Bugünkü adımın hazır"),
      donePromptLabel: t("Bugün tamam!"),
    });
  }, [profile, practice, todayMinutes]);

  // Smart reminders (lib/notifications.ts): what is done today and what comes next, so the day's one reminder names the
  // actual next step. Without this context nothing is ever scheduled, even after the learner said yes.
  useEffect(() => {
    if (!profile || !practice || !progress) return;
    const todayDone = todayMinutes > 0;
    const now = new Date();
    const monday = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)));
    const today = todayKey();
    const weekRows = practice.filter((p) => p.practice_date >= monday && p.practice_date <= today && (p.minutes_practiced ?? 0) > 0);
    const step = current.step;
    const unitTitle = loc(current.unit.title);
    // The unit-end rehearsal is titled "Mivo ile: …"; the reminder already speaks as Mivo.
    const title = stepTitle(step).replace(/^[^:]{1,20}:\s*/, '');
    void scheduleSmartNotifications({
      name: profile.display_name?.split(' ')[0] || t("Konuşmacı"),
      streak: profile.streak_count ?? 0,
      todayDone,
      nextSummary: `${unitTitle} · ${title}`,
      nextKind: step.kind === 'reading' ? 'reading' : step.kind === 'scene' ? 'scene' : 'vocab',
      nextTitle: title,
      topicTitle: unitTitle,
      // Every finished activity logs 5 practice minutes (backend DAILY_TASK_MINUTES).
      week: {
        days: weekRows.length,
        activities: Math.round(weekRows.reduce((sum, p) => sum + (p.minutes_practiced ?? 0), 0) / 5),
        words: 0,
      },
    });
    if (todayDone) void askForNotificationsOnce();
  }, [profile, practice, progress, todayMinutes, current]);

  /**
   * Mivo's report in the open card: on the next step today's state (level done, streak at risk, goal done), else the
   * previous episode's recap, the story, or what the step is for.
   */
  const mivoSays = (f: FlatStep) => {
    const s = f.step;
    if (f.index === current.index) {
      if (levelDone && nextLevel) return t("Tebrikler, bu hikâyeyi bitirdin! 🎉 Hazırsan bir sonraki seviyede yeni bir hikâye seni bekliyor.");
      if (streakAtRisk) return t("{{n}} günlük serin var! Bugün 5 dakika ayırsan yeter, hadi şu bölümü bitirelim.", { n: profile?.streak_count ?? 0 });
      if (goalDone) return t("Bugünkü hedefin tamam, harikasın! İstersen bir bölüm daha okuyalım.");
    }
    if (s.kind === 'reading' && s.episode.recap) return loc(s.episode.recap);
    if (s.kind === 'reading') return loc(level.story.blurb);
    if (stepType(s) === 'scene') return t("Ünitede öğrendiklerini benimle konuşarak dene!");
    if (stepType(s) === 'vocab') return t("Kısa bir kelime molası: dinle, eşleştir, cebe koy.");
    return loc(level.story.blurb);
  };

  const openStep = (s: PathStep) => {
    if (s.kind === 'reading') navigation.navigate('PathLesson', { stepId: s.id });
    else if (s.kind === 'vocab') navigation.navigate('PathVocab', { stepId: s.id });
    else if (s.kind === 'room') navigation.navigate('WordRoom', { roomId: s.roomId, pathStepId: s.id });
    else if (s.kind === 'scene') {
      // End of the unit: not a Scenes-tab scene but Mivo as coach, rehearsing real life with the unit's grammar and
      // words. The room writes the earned stars to this step; until then it stays open (or is skipped).
      const unit = steps.find((f) => f.step.id === s.id)?.unit;
      if (!unit) return;
      // Free plan: the rehearsal is free in each level's first unit, Pro after it (the story stays free).
      if (isPro === false && unit.number !== 1) {
        trackEvent('paywall_opened', { source: 'path_rehearsal', step_id: s.id, level: level.id });
        navigation.navigate('Paywall');
        return;
      }
      const readings = unit.steps.flatMap((x) => (x.kind === 'reading' ? [x.episode] : []));
      const unitFocus = {
        stepId: s.id,
        title: loc(unit.title),
        // The step's own situation ("Mivo ile: Dil kursunda ilk gün" → "Dil kursunda ilk gün"), so the room matches the card.
        situation: loc(s.title).replace(/^[^:]{1,20}:\s*/, ''),
        points: readings.map((e) => loc(e.grammar)),
        words: [...new Set(readings.flatMap((e) => e.words.slice(0, 4).map((w) => w.en)))].slice(0, 14),
      };
      trackEvent('unit_rehearsal_opened', { step_id: s.id, level: level.id });
      transitionTo(() => navigation.navigate('FreeChatRoom', { unitFocus, origin: 'path' }), t("Mivo hazırlanıyor…"));
    }
  };

  // A tap on a reminder opens the app on the next step, like the widget.
  useEffect(() => {
    let off = () => {};
    let alive = true;
    void onReminderTap(requestOpenNextStep).then((unsubscribe) => {
      if (alive) off = unsubscribe;
      else unsubscribe();
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  // A tap on the home-screen widget (spekvia://next) starts the learner's next step once the progress is read.
  const openStepRef = useRef(openStep);
  openStepRef.current = openStep;
  useEffect(() => {
    if (!progress) return;
    const go = () => {
      if (!takeOpenNextStepRequest()) return;
      if (!isPassed(progress, current.step.id)) openStepRef.current(current.step);
    };
    go();
    return onOpenNextStepRequest(go);
  }, [progress, current]);

  // The head: the open step's unit, its steps as bars and its stars.
  const unit = focused.unit;
  const unitStars = progress ? unit.steps.reduce((n, s) => n + Math.min(3, starsOf(progress, s.id)), 0) : 0;
  const unitPassed = progress ? unit.steps.filter((s) => isPassed(progress, s.id)).length : 0;
  const colX = (i: number) => Math.round(winW * COLUMNS[i % COLUMNS.length]);

  // Mivo beside the next step: on the side with room, his feet level with the bottom of the picture.
  const buddy = (() => {
    if (!progress) return null;
    const i = Math.min(buddyAt, steps.length - 1);
    const top = nodeY.current[i];
    const off = nodeOff.current[i];
    if (top == null || off == null) return null;
    const ring = (i === selected ? NODE_NOW : NODE) + RING_PAD * 2;
    const blockW = 230;
    const cx = Math.max(8, Math.min(winW - blockW - 8, colX(i) - blockW / 2)) + blockW / 2;
    const onRight = cx <= winW / 2 + 1;
    const bx = Math.max(4, Math.min(winW - BUDDY_W - 4, onRight ? cx + ring / 2 + 4 : cx - ring / 2 - 4 - BUDDY_W));
    return { x: Math.round(bx), y: Math.round(top + off + ring - BUDDY_H + 6) };
  })();
  /** A tap on Mivo: a hop, a wave and one short line about the day. */
  const tapBuddy = () => {
    void haptics.light();
    playSfx('tap');
    const lines = [mivoSays(focused), mivoSays(focused), t("Hadi, sıradaki bölüm seni bekliyor!"), t("Buradayım, birlikte devam edelim.")];
    if (profile?.streak_count) lines.push(t("{{n}} günlük seri, harikasın!", { n: profile.streak_count }));
    if (goalDone) lines.push(t("Bugünkü hedefin tamam!"));
    buddyMoment('wave', lines[Math.floor(Math.random() * lines.length)], 1600);
  };
  // He waves hello when the road opens.
  const greeted = useRef(false);
  useEffect(() => {
    if (!progress || greeted.current) return;
    greeted.current = true;
    const id = setTimeout(() => {
      if (!celebrate) buddyMoment('wave', null, 1500);
    }, 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!progress]);

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
        <View style={styles.head}>
          <Pressable onPress={() => setIntroOpen(true)} style={{ flexShrink: 1 }} accessibilityRole="button" accessibilityHint={loc(level.story.title)}>
            <Text style={styles.kicker}>
              {level.id} · {t("Ünite {{n}}", { n: unit.number })}
            </Text>
            <Text style={styles.title} numberOfLines={1}>
              {loc(unit.title)}
            </Text>
          </Pressable>
          <View style={styles.headChips}>
            {isPro === false ? (
              <ProBadge
                onPress={() => {
                  trackEvent('paywall_opened', { source: 'home_pro_pill' });
                  navigation.navigate('Paywall');
                }}
              />
            ) : null}
            <GoalChip minutes={todayMinutes} target={target} />
            <View style={styles.chip} accessibilityLabel={`${profile?.streak_count ?? 0} ${t("gün serisi")}`}>
              <Ionicons name="flame" size={16} color={C.coral} />
              <Text style={styles.chipText}>{profile?.streak_count ?? 0}</Text>
            </View>
          </View>
        </View>

        {levelDone ? (
          <View style={styles.headCard}>
            <Text style={styles.doneTitle}>{loc(level.story.title)} ✓</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {nextLevel ? (
                <Pressable onPress={goNextLevel} style={({ pressed }) => [styles.smallBtn, styles.smallBtnInk, pressed && styles.pressed]} accessibilityRole="button">
                  <Text style={[styles.smallBtnText, { color: '#FFFFFF' }]}>{t("Sonraki seviye: {{level}}", { level: nextLevel.id })}</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  void Share.share({
                    message: t("Spekvia'da {{level}} hikâyesini bitirdim: \"{{story}}\" 🎉 İngilizceyi hikâyelerle öğreniyorum: https://spekvia.com", {
                      level: level.id,
                      story: loc(level.story.title),
                    }),
                  })
                }
                style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.smallBtnText}>{t("Paylaş")}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.headCard}>
            <WeekStrip practice={practice ?? []} target={target} />
            <View style={styles.bars}>
              {unit.steps.map((s) => {
                const share = progress ? Math.min(3, starsOf(progress, s.id)) / 3 : 0;
                const passed = progress ? isPassed(progress, s.id) : false;
                const fill = passed && share === 0 ? 1 : share;
                return (
                  <View key={s.id} style={styles.bar}>
                    <View style={[styles.barFill, { width: `${Math.round(fill * 100)}%` }]} />
                  </View>
                );
              })}
            </View>
            <View style={styles.headStats}>
              <Text style={styles.stat}>{t("{{n}} / {{total}} adım", { n: unitPassed, total: unit.steps.length })}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="star" size={13} color={C.gold} />
                <Text style={styles.stat}>{t("{{n}} / {{total}} yıldız", { n: unitStars, total: unit.steps.length * 3 })}</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ flex: 1 }}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: barTop + 150 }}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setCardOpen(false)}
          >
            {steps.map((f, i) => {
              const prevX = i > 0 ? colX(i - 1) : colX(i);
              const x = colX(i);
              const newUnit = i > 0 && f.unit.id !== steps[i - 1].unit.id;
              return (
                <View key={f.step.id} onLayout={(e) => {
                    nodeY.current[i] = e.nativeEvent.layout.y;
                    if (pendingScroll.current === i) scrollToStep(i, false);
                    layoutChanged();
                  }}>
                  {newUnit ? (
                    <View style={styles.unitSepWrap}>
                      {(() => {
                        const done = steps[i - 1].unit;
                        const finished = !!progress && done.steps.every((st) => isPassed(progress, st.id));
                        const state = !finished ? 'locked' : readLetters.has(done.id) ? 'read' : 'ready';
                        return (
                          <LetterNode
                            state={state}
                            onPress={() => {
                              void haptics.light();
                              if (state === 'locked') {
                                buddyMoment('idle', t("Üniteyi bitirince Mivo'dan bir mektup var!"), 1800);
                                return;
                              }
                              const stars = done.steps.reduce((n, st) => n + Math.min(3, starsOf(progress!, st.id)), 0);
                              setLetter(letterFor(done, f.unit, stars));
                              markLetterRead(done.id);
                            }}
                          />
                        );
                      })()}
                    <View style={styles.unitSep}>
                      <View style={styles.unitSepLine} />
                      <Text style={styles.unitSepText} numberOfLines={1}>
                        {t("Ünite {{n}}", { n: f.unit.number })} · {loc(f.unit.title)}
                      </Text>
                      <View style={styles.unitSepLine} />
                    </View>
                    </View>
                  ) : i > 0 ? (
                    <Svg width={winW} height={LINK_H}>
                      <Path
                        d={`M${prevX} 0 C ${prevX} ${LINK_H * 0.6}, ${x} ${LINK_H * 0.4}, ${x} ${LINK_H}`}
                        stroke={C.dots}
                        strokeWidth={2}
                        strokeDasharray="2 8"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </Svg>
                  ) : null}
                  <View onLayout={(e) => {
                      nodeOff.current[i] = e.nativeEvent.layout.y;
                      layoutChanged();
                    }}>
                    <StepNode
                      f={f}
                      x={x}
                      winW={winW}
                      progress={progress}
                      open={i === selected}
                      isNext={i === current.index}
                      award={celebrate?.id === f.step.id ? celebrate : null}
                      locked={f.step.kind === 'soon' || i > current.index}
                      onPress={() => {
                        if (f.step.kind === 'soon' || i > current.index) {
                          void haptics.light();
                          buddyMoment(
                            'idle',
                            f.step.kind === 'soon'
                              ? t("Bu bölüm çok yakında geliyor!")
                              : i === current.index + 1 && current.step.kind === 'reading'
                                ? t("Bu bölümden 2 yıldız topla, sıradaki açılsın.")
                                : t("Önce sıradaki bölümü bitir, yol buraya kadar açılır."),
                            1800
                          );
                          return;
                        }
                        void haptics.light();
                        if (i !== selected) {
                          cancelAdvance();
                          setCelebrate(null);
                          setCardOpen(true);
                        } else {
                          // A second tap on the open step folds its card away.
                          setCardOpen((o) => !o);
                        }
                        setSelected(i);
                      }}
                    />
                  </View>
                </View>
              );
            })}
            {buddy ? (
              <MivoBuddy x={buddy.x} y={buddy.y} mood={buddyMood} line={buddyLine} still={!!reducedMotion} screenW={winW} onPress={tapBuddy} />
            ) : null}
          </ScrollView>
          <LinearGradient pointerEvents="none" colors={['rgba(245,245,247,0)', C.floor]} locations={[0, 0.55]} style={[styles.bottomFade, { height: barTop + 150 }]} />
        </View>
      </SafeAreaView>

      {progress && cardOpen ? (
        <View pointerEvents="box-none" style={[styles.nowWrap, { bottom: barTop + 10 }]}>
          <FadeIn key={focused.step.id} from={14} duration={240}>
            <NowCard
              f={focused}
              progress={progress}
              locked={focused.step.kind === 'soon' || focused.index > current.index}
              proLock={isPro === false && focused.step.kind === 'scene' && focused.unit.number !== 1}
              onOpen={() => {
                cancelAdvance();
                setCelebrate(null);
                openStep(focused.step);
              }}
              onGuide={() => navigation.navigate('PathGuide', { stepId: focused.step.id })}
              onSkip={async () => {
                await skipStep(focused.step.id);
                reload();
              }}
              onClose={() => setCardOpen(false)}
            />
          </FadeIn>
        </View>
      ) : progress ? (
        // Folded: a small pill on the right that always leads back to the open step.
        <View pointerEvents="box-none" style={[styles.pillWrap, { bottom: barTop + 10 }]}>
          <FadeIn key={`pill-${focused.step.id}`} from={10} duration={220}>
            <Pressable
              onPress={() => {
                void haptics.light();
                setCardOpen(true);
              }}
              style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={stepTitle(focused.step)}
              accessibilityHint={t("Bölüm kartını aç")}
            >
              <View style={[styles.pillThumb, { backgroundColor: TINT[stepType(focused.step)].bg }]}>
                <Image source={stepArt(focused) ?? mivoHomeImages.lessonGuide} style={styles.pillThumbImg} resizeMode="cover" />
              </View>
              <Text style={styles.pillText} numberOfLines={1}>
                {isDone(progress, focused.step.id)
                  ? t("Tekrarla")
                  : stepType(focused.step) === 'scene'
                    ? t("Konuş")
                    : starsOf(progress, focused.step.id) > 0
                      ? t("Devam et")
                      : t("Başla")}
              </Text>
              <Ionicons name="chevron-up" size={16} color="#FFFFFF" />
            </Pressable>
          </FadeIn>
        </View>
      ) : null}

      <LetterSheet content={letter} visible={!!letter} onClose={() => setLetter(null)} />
      <StoryIntroSheet
        level={level}
        visible={introOpen}
        onClose={() => setIntroOpen(false)}
        // Nothing done in this level yet: the button opens the first lesson (right after onboarding).
        onStart={progress && current.index === 0 && starsOf(progress, current.step.id) === 0 ? () => openStep(current.step) : undefined}
      />
    </View>
  );
}

/** The way to Pro on Bugün: a gold crown badge that wobbles with sparkles now and then (every few seconds). */
function ProBadge({ onPress }: { onPress: () => void }) {
  const lottie = useRef<LottieView>(null);
  const again = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (again.current) clearTimeout(again.current);
  }, []);
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.proBadge, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t("Spekvia Pro")}>
      <LottieView
        ref={lottie}
        source={lottieAnims.pro}
        autoPlay
        loop={false}
        style={styles.proLottie}
        onAnimationFinish={() => {
          again.current = setTimeout(() => lottie.current?.play(), 5000);
        }}
      />
    </Pressable>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Today's goal as a small ring next to the streak: it fills with the minutes practised today and turns gold with a
 * pop when the daily target is reached ("3/10 dk" → "10/10 dk").
 */
function GoalChip({ minutes, target }: { minutes: number; target: number }) {
  const share = target > 0 ? Math.min(1, minutes / target) : 0;
  const done = share >= 1;
  const fill = useRef(new Animated.Value(share)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const wasDone = useRef(done);
  useEffect(() => {
    Animated.timing(fill, { toValue: share, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    if (done && !wasDone.current) {
      pop.setValue(0.7);
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    }
    wasDone.current = done;
  }, [share, done, fill, pop]);
  const size = 20;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={styles.chip} accessibilityLabel={t("Bugünkü hedef: {{m}} / {{t}} dakika", { m: Math.round(minutes), t: target })}>
      <Animated.View style={{ width: size, height: size, transform: [{ scale: pop }] }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.line} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={done ? C.gold : C.ink}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [c, 0] })}
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        {done ? (
          <View style={styles.goalTick}>
            <Ionicons name="checkmark" size={11} color={C.gold} />
          </View>
        ) : null}
      </Animated.View>
      <Text style={[styles.chipText, done && { color: '#9A6200' }]}>
        {Math.round(Math.min(minutes, 999))}/{target} {t("dk")}
      </Text>
    </View>
  );
}

/**
 * This week, Monday to Sunday, as a chain: a gold dot with a tick for a day with practice, today ringed in ink until
 * something is done, the days to come light grey. Keeping the chain unbroken is the point.
 */
function WeekStrip({ practice, target }: { practice: ProgressOut[]; target: number }) {
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const labels = [t("Pzt"), t("Sal"), t("Çar"), t("Per"), t("Cum"), t("Cmt"), t("Paz")];
  const byDay = new Map(practice.map((p) => [p.practice_date, p.minutes_practiced ?? 0]));
  return (
    <View style={styles.week}>
      {labels.map((label, k) => {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + k);
        const key = localDay(day);
        const minutes = byDay.get(key) ?? 0;
        const isToday = k === mondayOffset;
        const future = k > mondayOffset;
        const did = minutes > 0;
        const full = minutes >= target;
        return (
          <View key={label} style={styles.weekDay}>
            <Text style={[styles.weekLabel, isToday && { color: C.ink, fontFamily: fonts.headingBold }]}>{label}</Text>
            <View
              style={[
                styles.weekDot,
                did ? (full ? styles.weekDotFull : styles.weekDotSome) : isToday ? styles.weekDotToday : future ? styles.weekDotFuture : styles.weekDotMissed,
              ]}
            >
              {did ? <Ionicons name="checkmark" size={13} color={full ? '#FFFFFF' : '#9A6200'} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function AwardSlot({ index, earned, size, active = false, smiling = false, award }: {
  index: number; earned: boolean; size: number; active?: boolean; smiling?: boolean; award?: StarAward | null;
}) {
  if (earned && award && index >= award.from && index < award.to) {
    return <PathStarAward key={award.key} size={size} smiling={smiling} delay={120 + (index - award.from) * STAR_STAGGER} />;
  }
  return <PathRewardStar size={size} earned={earned} active={active} smiling={smiling} />;
}

/** Three stars: one per part (a word or scene step earns 1–3 stars from its result). */
function Stars({ n, size, award }: { n: number; size: number; award?: StarAward | null }) {
  return (
    <View style={styles.starRow} accessible accessibilityLabel={t("{{n}} / 3 yıldız", { n })}>
      {[0, 1, 2].map((index) => (
        <View key={index} style={{ width: size, height: size }}>
          <AwardSlot index={index} earned={index < n} size={size} award={award} smiling={!!award && index === 2 && n === 3} />
        </View>
      ))}
    </View>
  );
}

/** One step on the road: its round picture, title and stars, centred on its column. */
/** The step's progress around its picture: one arc per part, gold when earned, ink for the part that comes next. */
function PartRing({ size, stars, next, locked, thick }: { size: number; stars: number; next: number | null; locked: boolean; thick: boolean }) {
  const stroke = thick ? 7 : 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = 14;
  const arc = c / 3 - gap;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
      {[0, 1, 2].map((k) => (
        <Circle
          key={k}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={locked ? '#E6E6EA' : k < stars ? C.gold : k === next ? C.ink : '#DCDCE1'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arc} ${c}`}
          rotation={-90 + ((gap / 2) / c) * 360 + k * 120}
          origin={`${size / 2}, ${size / 2}`}
        />
      ))}
    </Svg>
  );
}

/** One step on the road: its round picture in the three-part ring, its title and stars, centred on its column. */
function StepNode({
  f,
  x,
  winW,
  progress,
  open,
  isNext,
  award,
  locked,
  onPress,
}: {
  f: FlatStep;
  x: number;
  winW: number;
  progress: PathProgress | null;
  open: boolean;
  /** The learner's next step: the ring shows the part that comes next. */
  isNext: boolean;
  award: StarAward | null;
  locked: boolean;
  onPress: () => void;
}) {
  const s = f.step;
  const art = stepArt(f);
  const stars = progress ? Math.min(3, starsOf(progress, s.id)) : 0;
  const size = open ? NODE_NOW : NODE;
  const ring = size + RING_PAD * 2;
  const blockW = 230;
  const tint = TINT[stepType(s)];
  const left = Math.max(8, Math.min(winW - blockW - 8, x - blockW / 2));
  const fallback = stepType(s) === 'scene' ? mivoVoiceImages.speak : mivoHomeImages.lessonGuide;
  return (
    <View style={{ width: blockW, marginLeft: left, alignItems: 'center', gap: 8 }}>
      {open ? <View pointerEvents="none" style={[styles.glow, { backgroundColor: tint.bg, left: (blockW - ring - 40) / 2, width: ring + 40, height: ring + 40, borderRadius: (ring + 40) / 2 }]} /> : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${stepTitle(s)}. ${t("{{n}} / 3 yıldız", { n: stars })}`}
        accessibilityState={{ disabled: locked, selected: open }}
        style={({ pressed }) => [styles.nodeRing, open && styles.nodeRingNow, { width: ring, height: ring, borderRadius: ring / 2 }, pressed && !locked && styles.pressed]}
      >
        <PartRing size={ring} stars={stars} next={isNext && !locked && stars < 3 ? stars : null} locked={locked} thick={open} />
        <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: locked ? C.art : tint.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Image
            source={art ?? fallback}
            // Locked: a soft, blurred glimpse of what comes (colour kept), not a grey stamp.
            blurRadius={locked && art ? 7 : 0}
            style={art ? { width: size, height: size, opacity: locked ? 0.85 : 1 } : { width: size * 0.7, height: size * 0.7, opacity: locked ? 0.4 : 1 }}
            resizeMode={art ? 'cover' : 'contain'}
          />
          {locked ? (
            <>
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.lockVeil]} />
              <View style={styles.lock}>
                <Ionicons name="lock-closed" size={14} color={C.ink} />
              </View>
            </>
          ) : null}
        </View>
      </Pressable>
      <Text style={[styles.nodeTitle, open && styles.nodeTitleOpen, locked && { color: C.muted }]} numberOfLines={2}>
        {stepTitle(s)}
      </Text>
      {!locked ? <Stars n={stars} size={23} award={award} /> : null}
    </View>
  );
}

/** The open step's card under its picture: the step, its parts as a starred stepper, one button. */
/**
 * The open step's card, floating right above the tab bar (like a music app's mini player): picture, what comes
 * next, one button, and the three parts as a thin line. Picking another step on the road swaps it.
 */
function NowCard({
  f,
  progress,
  locked,
  proLock,
  onOpen,
  onGuide,
  onSkip,
  onClose,
}: {
  f: FlatStep;
  progress: PathProgress;
  locked: boolean;
  proLock: boolean;
  onOpen: () => void;
  onGuide: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const s = f.step;
  const type = stepType(s);
  const soon = s.kind === 'soon';
  const stars = Math.min(3, starsOf(progress, s.id));
  const done = isDone(progress, s.id);
  const passed = isPassed(progress, s.id);
  const parts = PART_NAMES();
  const nextPart = Math.min(stars, 2);
  const art = stepArt(f);
  const fallback = type === 'scene' ? mivoVoiceImages.speak : mivoHomeImages.lessonGuide;
  const kicker = locked
    ? t("Kilitli")
    : s.kind === 'reading'
      ? done
        ? `${t("Bölüm {{n}}", { n: s.episode.number })} · ${t("{{n}} / 3 yıldız", { n: stars })}`
        : `${t("Bölüm {{n}}", { n: s.episode.number })} · ${parts[nextPart]} · ${t("~{{n}} dk", { n: s.episode.minutes })}`
      : s.kind === 'vocab'
        ? t("{{n}} kelime", { n: s.words.length })
        : type === 'scene'
          ? t("Gerçek hayata hazırlık")
          : s.kind === 'soon' && s.grammar
            ? loc(s.grammar)
            : '';
  const cta = soon
    ? t("Yakında")
    : locked
      ? t("Kilitli")
      : type === 'scene'
        ? proLock
          ? t("Pro ile prova et")
          : t("Konuş")
        : done
          ? t("Tekrarla")
          : stars > 0
            ? t("Devam et")
            : t("Başla");
  const replay = done && !locked && !proLock;
  const off = locked || soon;

  return (
    <View style={styles.now}>
      <Pressable onPress={onClose} hitSlop={{ top: 10, bottom: 6, left: 40, right: 40 }} style={styles.nowGrab} accessibilityRole="button" accessibilityLabel={t("Kapat")}>
        <View style={styles.nowGrabBar} />
      </Pressable>
      <View style={styles.nowRow}>
        <View style={[styles.nowThumb, { backgroundColor: TINT[type].bg }]}>
          <Image source={art ?? fallback} style={art ? styles.nowThumbImg : styles.nowThumbFallback} resizeMode={art ? 'cover' : 'contain'} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {kicker ? (
            <Text style={styles.nowKicker} numberOfLines={1}>
              {kicker}
            </Text>
          ) : null}
          <Text style={styles.nowTitle} numberOfLines={1}>
            {stepTitle(s)}
          </Text>
        </View>
        {!off ? (
          <Pressable onPress={onGuide} hitSlop={6} style={({ pressed }) => [styles.nowGuide, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={s.kind === 'reading' ? t("Bölüm rehberini aç") : t("Ünite rehberini aç")}>
            <Ionicons name="book-outline" size={18} color={C.ink} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={onOpen}
          disabled={off}
          style={({ pressed }) => [styles.nowCta, replay && styles.nowCtaReplay, off && styles.nowCtaOff, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={cta}
        >
          <Ionicons name={proLock ? 'lock-closed' : off ? 'lock-closed' : replay ? 'refresh' : type === 'scene' ? 'mic' : 'play'} size={14} color={replay || off ? C.ink : '#FFFFFF'} />
          <Text style={[styles.nowCtaText, (replay || off) && { color: off ? C.muted : C.ink }]} numberOfLines={1}>
            {cta}
          </Text>
        </Pressable>
      </View>
      {!off ? (
        <View style={styles.nowFoot}>
          <View style={styles.nowParts}>
            {[0, 1, 2].map((k) => (
              <View key={k} style={[styles.nowPart, { backgroundColor: k < stars ? C.gold : k === nextPart && !done ? C.ink : C.line }]} />
            ))}
          </View>
          {type === 'scene' && !passed ? (
            // The rehearsal is optional: the learner can go on reading without speaking.
            <Pressable onPress={onSkip} hitSlop={8} style={styles.linkBtn} accessibilityRole="button" accessibilityLabel={t("Şimdilik geç, okumaya devam et")}>
              <Text style={styles.linkText}>{t("Şimdilik geç")}</Text>
              <Ionicons name="play-skip-forward" size={12} color={C.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const shadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.06,
  shadowRadius: 20,
  elevation: 3,
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.floor },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  kicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.6, color: C.muted },
  title: { fontFamily: fonts.headingBold, fontSize: 28, letterSpacing: -0.6, color: C.ink, marginTop: 2 },
  headChips: { flexDirection: 'row', gap: 6, marginBottom: 2 },
  chip: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipText: { fontFamily: fonts.headingBold, fontSize: 14, color: C.ink },
  headCard: { marginHorizontal: 20, marginTop: 16, marginBottom: 4, backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 10 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: C.ink },
  headStats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stat: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: C.muted },
  doneTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: C.ink },
  smallBtn: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.floor, alignItems: 'center', justifyContent: 'center' },
  smallBtnInk: { backgroundColor: C.ink },
  smallBtnText: { fontFamily: fonts.headingBold, fontSize: 14, color: C.ink },

  unitSepWrap: { alignItems: 'center', paddingTop: 22, gap: 2 },
  proBadge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginVertical: -4 },
  proLottie: { width: 48, height: 48 },
  unitSep: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 24 },
  unitSepLine: { flex: 1, height: 1, backgroundColor: C.line },
  unitSepText: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.4, color: C.muted, maxWidth: '70%' },

  glow: { position: 'absolute', top: -24 },
  nodeRing: { alignItems: 'center', justifyContent: 'center' },
  nodeRingNow: { backgroundColor: C.card, ...shadow, shadowOpacity: 0.12 },
  lock: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  lockVeil: { backgroundColor: 'rgba(255,255,255,0.18)' },
  goalTick: { position: 'absolute', left: 0, top: 0, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 2 },
  weekDay: { alignItems: 'center', gap: 5, width: 36 },
  weekLabel: { fontFamily: fonts.headingSemiBold, fontSize: 11, color: C.muted },
  weekDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  weekDotFull: { backgroundColor: C.gold },
  weekDotSome: { backgroundColor: C.goldTint, borderWidth: 1.5, borderColor: C.gold },
  weekDotToday: { borderWidth: 2, borderColor: C.ink, borderStyle: 'dashed' },
  weekDotFuture: { backgroundColor: C.floor },
  weekDotMissed: { backgroundColor: C.line },
  nodeTitle: { fontFamily: fonts.headingSemiBold, fontSize: 14, lineHeight: 18, color: C.ink, textAlign: 'center' },
  nodeTitleOpen: { fontFamily: fonts.headingBold, fontSize: 15 },
  starRow: { flexDirection: 'row', gap: 5 },

  card: { marginHorizontal: 20, marginTop: 16, backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 16, ...shadow },
  pointer: { position: 'absolute', top: -7, width: 14, height: 14, borderRadius: 3, backgroundColor: C.card, transform: [{ rotate: '45deg' }] },
  cardKicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase' },
  cardTitle: { fontFamily: fonts.headingBold, fontSize: 18, lineHeight: 24, color: C.ink, textAlign: 'center' },
  stepper: { flexDirection: 'row' },
  stepItem: { flex: 1, alignItems: 'center', gap: 6 },
  stepLink: { width: 24, height: 2, marginTop: CARD_STAR_SLOT / 2 - 1 },
  stepDot: { width: CARD_STAR_SLOT, height: CARD_STAR_SLOT, borderRadius: CARD_STAR_SLOT / 2, alignItems: 'center', justifyContent: 'center' },
  stepStar: { width: CARD_STAR, height: CARD_STAR },
  stepDotGot: { backgroundColor: C.goldTint },
  stepDotNow: { borderWidth: 2, borderColor: C.ink },
  stepDotTodo: { backgroundColor: C.floor },
  stepName: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: C.ink },
  cta: { height: 52, borderRadius: 26, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  ctaReplay: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line },
  ctaOff: { backgroundColor: C.floor },
  ctaText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
  mivoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mivoFace: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.goldTint },
  mivoBubble: { flex: 1, borderRadius: 16, borderTopLeftRadius: 6, paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  mivoTail: { position: 'absolute', left: -5, top: 12, width: 10, height: 10, transform: [{ rotate: '45deg' }] },
  mivoText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: C.ink },
  mivoLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mivoLinkText: { fontFamily: fonts.headingBold, fontSize: 13, color: C.ink },
  cardLinks: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: -4 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 },
  linkText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: C.muted },
  pressed: { transform: [{ scale: 0.97 }] },
  bottomFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 },
  nowWrap: { position: 'absolute', left: 14, right: 14 },
  pillWrap: { position: 'absolute', right: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingLeft: 6, paddingRight: 14, borderRadius: 24, backgroundColor: C.ink, shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  pillThumb: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden' },
  pillThumbImg: { width: 36, height: 36 },
  pillText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF', maxWidth: 120 },
  nowGrab: { alignSelf: 'center', paddingVertical: 2, marginTop: -4, marginBottom: -4 },
  nowGrabBar: { width: 36, height: 4, borderRadius: 2, backgroundColor: C.line },
  now: { backgroundColor: C.card, borderRadius: 24, paddingVertical: 10, paddingLeft: 10, paddingRight: 10, gap: 10, shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  nowRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nowThumb: { width: 54, height: 54, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  nowThumbImg: { width: 54, height: 54 },
  nowThumbFallback: { width: 40, height: 40 },
  nowKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase' },
  nowTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: C.ink },
  nowGuide: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.floor, alignItems: 'center', justifyContent: 'center' },
  nowCta: { height: 44, borderRadius: 22, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, maxWidth: 150 },
  nowCtaReplay: { backgroundColor: C.floor },
  nowCtaOff: { backgroundColor: C.floor },
  nowCtaText: { flexShrink: 1, fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },
  nowFoot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  nowParts: { flex: 1, flexDirection: 'row', gap: 4 },
  nowPart: { flex: 1, height: 4, borderRadius: 2 },
});
