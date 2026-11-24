import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, Modal, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { LinearGradient } from 'expo-linear-gradient';

import { vocabArt, stateImages } from '../assets/images';
import { wordImage } from '../assets/wordImages';
import { BouncyPressable } from '../components/BouncyPressable';
import { WeekActivity } from '../components/vocab/WeekActivity';
import { Button } from '../components/Button';

import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { FlashCard, type FlashCardHandle } from '../components/vocab/FlashCard';
import { AddWordIcon, CardsIcon, GameIcon, MicIcon } from '../components/vocab/VocabIcons';
import Svg, { Circle } from 'react-native-svg';
import { pathLevel, stepTitle } from '../data/path';
import { usePathLevel } from '../lib/pathLevel';
import { currentStep, usePathProgress } from '../lib/pathProgress';
import { requestOpenNextStep } from '../widget/homeWidget';
import { ScreenHeader } from '../components/ScreenHeader';
import { TagSheet } from '../components/TagSheet';
import { Toast } from '../components/Toast';
import { CEFR_LEVELS } from '../constants/cefr';
import { prefetchPronunciation, usePronunciation } from '../hooks/usePronunciation';
import { api, apiErrorMessage } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { VP } from '../theme/vocabPalette';
import type { ProfileOut } from '../types/api';
import { isProUser } from '../lib/revenuecat';
import { useAnalytics } from '../lib/analytics';
import { formatIntervalLabel, predictNextIntervalDays } from '../lib/sm2Preview';
import { inFocus, migrateLocalFolders, NO_LEVEL, tagGroups } from '../lib/vocabGroups';
import type { MainTabScreenProps } from '../navigation/types';
import { colors, fonts, neutral, radii, shadow, spacing, tabColors } from '../theme/tokens';
import type {
  VocabCardCreate,
  VocabCardOut,
  VocabCardUpdate,
  VocabGrade,
} from '../types/api';
import { MivoLoader } from '../components/MivoLoader';
import { t } from '../i18n';

/** The three answers in the new practice: coral to see again, mint for known, sky for easy. */
const GRADE_LOOK: Record<VocabGrade, { label: () => string; bg: string; ink: string }> = {
  again: { label: () => t("Tekrar"), bg: '#FFE0DA', ink: '#B4402E' },
  good: { label: () => t("Bildim"), bg: tabColors.vocab.tint, ink: '#1F8A57' },
  easy: { label: () => t("Kolay"), bg: '#DDEEFF', ink: '#2F6FB0' },
};

const GRADE_BUTTONS: {
  grade: VocabGrade;
  label: string;
  iconName: 'refresh-outline' | 'thumbs-up-outline' | 'flash-outline';
  color: string;
  bgColor: string;
  borderColor: string;
}[] = [
  {
    grade: 'again',
    label: t("Tekrar"),
    iconName: 'refresh-outline',
    color: '#DC2626',
    bgColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  {
    grade: 'good',
    label: t("İyi"),
    iconName: 'thumbs-up-outline',
    color: colors.brand,
    bgColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  {
    grade: 'easy',
    label: t("Kolay"),
    iconName: 'flash-outline',
    color: '#059669',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
];

const CHEST_MILESTONES = [10, 25, 50, 100, 200, 500];

const POS_OPTIONS = [
  { id: 'noun', label: t("İsim"), color: '#2563EB' },
  { id: 'verb', label: t("Fiil"), color: '#059669' },
  { id: 'adjective', label: t("Sıfat"), color: '#D97706' },
  { id: 'adverb', label: t("Zarf"), color: '#7C3AED' },
  { id: 'phrase', label: t("Deyim"), color: '#DB2777' },
];

type MemoryBucket = 'fresh' | 'learning' | 'settling' | 'solid';
/** How settled a word is, from its SM-2 state (the same split as the home's memory tiles). */
function memoryBucket(c: VocabCardOut): MemoryBucket {
  if (c.sm2_repetitions === 0) return 'fresh';
  if (c.sm2_interval_days < 7) return 'learning';
  if (c.sm2_interval_days < 30) return 'settling';
  return 'solid';
}
/** Sandığım's tabs: everything, due today, or one memory bucket. */
type ChestTab = 'all' | 'due' | MemoryBucket;

/** Days from today to the next review (0 or less = due today). */
function daysUntil(nextReviewDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${nextReviewDate.slice(0, 10)}T00:00:00`);
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  return Number.isNaN(diff) ? 0 : diff;
}

/** next_review_date (YYYY-MM-DD) -> "Bugün tekrar" / "Yarın" / "5 gün sonra". */
function formatDueLabel(nextReviewDate: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${nextReviewDate.slice(0, 10)}T00:00:00`);
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (Number.isNaN(diff) || diff <= 0) return t("⏰ Bugün tekrar");
  if (diff === 1) return t("🗓 Yarın");
  return t("🗓 {{diff}} gün sonra", { diff });
}

function getChestProgress(total: number) {
  const nextMilestone =
    CHEST_MILESTONES.find((m) => m > total) ??
    CHEST_MILESTONES[CHEST_MILESTONES.length - 1];
  const prevMilestone =
    [0, ...CHEST_MILESTONES].filter((m) => m <= total).pop() ?? 0;
  const span = nextMilestone - prevMilestone;
  const progressInTier = span > 0 ? (total - prevMilestone) / span : 1;
  return { nextMilestone, progressInTier: Math.min(1, Math.max(0, progressInTier)) };
}

/** home = panel, practice = full-screen flashcard session, collection = "Sandığım" (saved words). */
type VocabMode = 'home' | 'practice' | 'collection';

export function VocabScreen({ navigation, route }: MainTabScreenProps<'Vocab'>) {
  const { finishTransition } = useMivoTransition();
  const queryClient = useQueryClient();
  const { track } = useAnalytics();

  // 1. Due Cards from Supabase (for SM-2 Review)
  const {
    data: dueCards,
    isLoading: dueLoading,
    isError: dueError,
    refetch: refetchDueCards,
  } = useQuery({
    queryKey: ['vocab-cards'],
    queryFn: () => api.get<VocabCardOut[]>('/vocab-cards'),
  });

  // 2. All Saved Cards from Supabase (for Dictionary & Lifetime count)
  const { data: allCards, isLoading: allLoading, isError: allError, refetch: refetchAllCards } = useQuery({
    queryKey: ['vocab-cards', 'all'],
    queryFn: () => api.get<VocabCardOut[]>('/vocab-cards?all=true'),
  });

  useFocusEffect(
    useCallback(() => {
      if (!dueLoading && !allLoading) finishTransition();
    }, [allLoading, dueLoading, finishTransition])
  );

  // The tab is a small dashboard; the flashcard session and the saved-words list open full screen (tab bar hidden).
  const [mode, setMode] = useState<VocabMode>('home');
  const [queue, setQueue] = useState<VocabCardOut[]>([]);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [reviewError, setReviewError] = useState<string | null>(null);
  // 'Tekrar' denen kartlar oturum sonuna geri eklenir (aynı gün yeniden görülür);
  // bu kartların ikinci gösterimi backend'e tekrar yazılmaz (XP/aralık şişmesin).
  const relearnIdsRef = useRef<Set<string>>(new Set());
  /** The card on top shows its meaning (back) or not (front). */
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<FlashCardHandle>(null);
  /** This session's first answers per card (a card graded "Tekrar" and seen again counts once). */
  const [sessionGrades, setSessionGrades] = useState({ again: 0, good: 0, easy: 0 });
  const [sessionMissed, setSessionMissed] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { pronounce, isPlaying } = usePronunciation();

  // Tags instead of the old phone-only folders (lib/vocabGroups.ts); those folders move into tags once.
  const [formTags, setFormTags] = useState<string[]>([]);
  const [newTagDraft, setNewTagDraft] = useState('');
  const [tagSheetCard, setTagSheetCard] = useState<VocabCardOut | null>(null);
  const [savingTags, setSavingTags] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  useEffect(() => {
    migrateLocalFolders().then((changed) => {
      if (changed) queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
    });
  }, [queryClient]);

  // Search & Filters in Dictionary
  const [searchQuery, setSearchQuery] = useState('');
  const [chestTab, setChestTab] = useState<ChestTab>('all');
  const [progressTab, setProgressTab] = useState<'memory' | 'week'>('memory');
  const [levelFilter, setLevelFilter] = useState<string | null>(null);
  const [posFilter, setPosFilter] = useState<string | null>(null);

  // Add/Edit Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [formTerm, setFormTerm] = useState('');
  const [formTranslation, setFormTranslation] = useState('');
  const [formExample, setFormExample] = useState('');
  const [formPos, setFormPos] = useState<string>('noun');
  const [formLevel, setFormLevel] = useState<string>('A2');
  const [isSaving, setIsSaving] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  /** The add sheet shows the word and its meaning; level, kind, a sentence and tags fold under "Daha fazla". */
  const [formMore, setFormMore] = useState(false);
  // The add sheet lifts itself by the keyboard's height (keyboard-avoiding views misjudge the window in a Modal).
  const keyboardHeight = useKeyboardHeight();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Errors are shown inside the form (a toast would sit behind the modal and nobody would see it).
  const [termError, setTermError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const termInputRef = useRef<TextInput>(null);
  const formScrollRef = useRef<ScrollView>(null);

  // Action Menu Bottom Sheet State (Long Press)
  const [actionCard, setActionCard] = useState<VocabCardOut | null>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  // Sync today's actually-due SM-2 cards into the review queue — only at a
  // safe boundary (screen focus), never on every background refetch. Grading
  // a card fires `invalidateQueries(['vocab-cards'])`, which used to re-run a
  // `useEffect` keyed on `dueCards` and blindly overwrite the local queue —
  // if that background refetch resolved late (e.g. two cards graded in quick
  // succession, responses arriving out of order), it could reintroduce a
  // card the user had just graded. Local removal (see handleGrade) is now
  // the sole source of truth mid-session; this only re-syncs when the tab
  // (re)gains focus, when no grading is in flight.
  // A practice of one group (Gruplarım → Çalış) fills the queue itself; the focus re-sync must not replace it.
  const groupSessionRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      refetchDueCards().then((result) => {
        if (result.data && !groupSessionRef.current) {
          relearnIdsRef.current.clear();
          setQueue(result.data);
        }
      });
    }, [refetchDueCards])
  );

  const cardsList = allCards ?? [];
  const totalCardsInChest = cardsList.length;
  const chestProgress = getChestProgress(totalCardsInChest);

  const allTags = useMemo(() => tagGroups(cardsList).map((g) => g.tag), [cardsList]);

  // Opened from Gruplarım: practise or browse one level or one tag.
  useEffect(() => {
    const params = route.params;
    if (!params || (!params.practice && !params.browse) || !allCards) return;
    if (params.practice) {
      const focus = params.practice;
      groupSessionRef.current = true;
      relearnIdsRef.current.clear();
      setQueue(allCards.filter((c) => inFocus(c, focus)));
      resetSession();
      setMode('practice');
    } else if (params.browse) {
      const focus = params.browse;
      setSearchQuery('');
      setPosFilter(null);
      setTagFilter(focus.kind === 'tag' ? focus.value : null);
      setLevelFilter(focus.kind === 'level' && focus.value !== NO_LEVEL ? focus.value : null);
      setMode('collection');
    }
    navigation.setParams({ practice: undefined, browse: undefined });
  }, [route.params, allCards, navigation]);

  // Back on the dashboard after a group session: the queue is today's review again.
  useEffect(() => {
    if (mode === 'home' && groupSessionRef.current) {
      groupSessionRef.current = false;
      setQueue(dueCards ?? []);
    }
  }, [mode, dueCards]);

  const currentCard = queue[0];

  // Sıradaki iki kartın sesini önceden indir — "Dinle"ye basınca bekleme olmasın.
  const nextTermsKey = `${queue[0]?.term ?? ''}|${queue[1]?.term ?? ''}`;
  useEffect(() => {
    prefetchPronunciation(queue[0]?.term);
    prefetchPronunciation(queue[1]?.term);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextTermsKey]);

  // Real forecast per grade for the card on top of the queue — classic SM-2
  // only tells "good" and "easy" apart from the 3rd successful review
  // onward, so a fixed "7+ gün sonra" label under "Kolay" was flat-out wrong
  // for a card's 1st or 2nd review (both land on the same interval as
  // "İyi" in that case). Mirrors backend/app/services/sm2.py exactly.
  const gradeForecastDays = useMemo(() => {
    if (!currentCard) return null;
    const { sm2_repetitions, sm2_ease_factor, sm2_interval_days } = currentCard;
    return {
      again: predictNextIntervalDays('again', sm2_repetitions, sm2_ease_factor, sm2_interval_days),
      good: predictNextIntervalDays('good', sm2_repetitions, sm2_ease_factor, sm2_interval_days),
      easy: predictNextIntervalDays('easy', sm2_repetitions, sm2_ease_factor, sm2_interval_days),
    };
  }, [currentCard]);

  const isRelearning = currentCard ? relearnIdsRef.current.has(currentCard.id) : false;
  const sessionTotal = reviewedCount + queue.length;
  const sessionPct = sessionTotal > 0 ? Math.round((reviewedCount / sessionTotal) * 100) : 0;
  const dueCount = dueCards?.length ?? 0;

  const handleGrade = async (grade: VocabGrade) => {
    if (!currentCard) return;
    const card = currentCard;
    const wasRelearn = relearnIdsRef.current.has(card.id);
    setReviewError(null);

    setFlipped(false);
    if (!wasRelearn) {
      setSessionGrades((g) => ({ ...g, [grade]: g[grade] + 1 }));
      if (grade === 'again') setSessionMissed((list) => (list.includes(card.term) ? list : [...list, card.term]));
    }
    if (grade === 'again') {
      // Unutulan kart bu oturumda sona eklenir — aynı gün tekrar görülsün.
      relearnIdsRef.current.add(card.id);
      setQueue((prev) => [...prev.slice(1), card]);
    } else {
      relearnIdsRef.current.delete(card.id);
      setQueue((prev) => prev.slice(1));
      setReviewedCount((c) => c + 1);
    }

    if (wasRelearn) return; // ikinci tur sadece oturum içi, backend'e yazılmaz

    try {
      await api.post(`/vocab-cards/${card.id}/review`, { grade });
      track('vocab_card_reviewed', { grade });
      queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      queryClient.invalidateQueries({ queryKey: ['vocab-cards', 'all'] });
    } catch (err) {
      setReviewError(apiErrorMessage(err, t("Kart güncellenemedi")));
    }
  };

  const handlePronounce = () => {
    if (!currentCard) return;
    pronounce(currentCard.term);
  };

  // Restart / Continuous Practice (SM-2 Free Practice)
  const handleRestartPractice = () => {
    if (cardsList.length > 0) {
      setQueue(cardsList);
      setReviewedCount(0);
      showToast(t("Tüm kelimelerle serbest pratik başlatıldı! 🔄"));
    }
  };

  // Open Create Modal
  const openCreateModal = () => {
    setEditingCardId(null);
    setFormTerm('');
    setFormTranslation('');
    setFormExample('');
    setFormPos('noun');
    setFormLevel('A2');
    setFormTags([]);
    setNewTagDraft('');
    setTermError(false);
    setFormError(null);
    setFormMore(false);
    setModalVisible(true);
  };

  const hasFormTag = (tag: string) => formTags.some((x) => x.toLowerCase() === tag.toLowerCase());
  const toggleFormTag = (tag: string) =>
    setFormTags((cur) => (cur.some((x) => x.toLowerCase() === tag.toLowerCase()) ? cur.filter((x) => x.toLowerCase() !== tag.toLowerCase()) : [...cur, tag]));
  const addFormTag = () => {
    const clean = newTagDraft.trim().slice(0, 40);
    if (clean && !hasFormTag(clean)) setFormTags((cur) => [...cur, clean]);
    setNewTagDraft('');
  };

  // Open Edit Modal
  const openEditModal = (card: VocabCardOut) => {
    setActionCard(null);
    setEditingCardId(card.id);
    setFormTerm(card.term);
    setFormTranslation(card.translation || '');
    setFormExample(card.example_sentence || '');
    setFormPos(card.part_of_speech ? card.part_of_speech.toLowerCase() : 'noun');
    setFormLevel(card.cefr_level ? card.cefr_level.toUpperCase() : 'A2');
    setFormTags(card.tags ?? []);
    setNewTagDraft('');
    setTermError(false);
    setFormError(null);
    setFormMore(Boolean(card.example_sentence || (card.tags ?? []).length));
    setModalVisible(true);
  };

  // Save (Create or Update) Word in Supabase & Selected Deck
  const handleSaveWord = async () => {
    if (!formTerm.trim()) {
      // Show where: mark the field, scroll up to it and put the cursor there.
      setTermError(true);
      formScrollRef.current?.scrollTo({ y: 0, animated: true });
      termInputRef.current?.focus();
      return;
    }

    setFormError(null);
    setIsSaving(true);
    const termClean = formTerm.trim();
    // Boş bırakılan alanlar uydurma metinle doldurulmuyor.
    const transClean = formTranslation.trim() || undefined;
    const exampleClean = formExample.trim() || undefined;

    try {
      if (editingCardId) {
        // UPDATE (PATCH)
        const updatePayload: VocabCardUpdate = {
          term: termClean,
          translation: transClean,
          example_sentence: exampleClean,
          part_of_speech: formPos,
          cefr_level: formLevel,
          tags: formTags,
        };
        await api.patch(`/vocab-cards/${editingCardId}`, updatePayload);
        showToast(t("“{{termClean}}” başarıyla güncellendi! ✏️✨", { termClean }));
      } else {
        // CREATE (POST)
        const createPayload: VocabCardCreate = {
          term: termClean,
          translation: transClean,
          example_sentence: exampleClean,
          part_of_speech: formPos,
          cefr_level: formLevel,
          source_label: t("Özel Giriş ✍️"),
          tags: formTags,
        };
        const created = await api.post<VocabCardOut>('/vocab-cards', createPayload);
        setQueue((prev) => [created, ...prev]);

        showToast(t("“{{termClean}}” ({{formLevel}} • {{formPos}}) kaydedildi! 📦✨", { termClean, formLevel, formPos }));
      }

      await queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      await queryClient.invalidateQueries({ queryKey: ['vocab-cards', 'all'] });
      setModalVisible(false);
      setEditingCardId(null);
    } catch (err) {
      // Keep the form open with everything the learner typed, and say what went wrong right above the button.
      setFormError(apiErrorMessage(err, t("Kaydedilemedi. Bağlantını kontrol edip tekrar dene.")));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTags = async (tags: string[]) => {
    if (!tagSheetCard) return;
    const term = tagSheetCard.term;
    setTagError(null);
    setSavingTags(true);
    try {
      await api.patch(`/vocab-cards/${tagSheetCard.id}`, { tags } satisfies VocabCardUpdate);
      await queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      setTagSheetCard(null);
      showToast(tags.length ? t("“{{term}}” etiketlendi: {{tags}}", { term, tags: tags.join(', ') }) : t("“{{term}}” etiketlerinden çıkarıldı", { term }));
    } catch (err) {
      setTagError(apiErrorMessage(err, t("Etiketler kaydedilemedi. Bağlantını kontrol edip tekrar dene.")));
    } finally {
      setSavingTags(false);
    }
  };

  // Delete Word from Supabase
  const handleDeleteWord = async (cardId: string, term: string) => {
    try {
      await api.delete(`/vocab-cards/${cardId}`);
      await queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      await queryClient.invalidateQueries({ queryKey: ['vocab-cards', 'all'] });
      setQueue((prev) => prev.filter((c) => c.id !== cardId));
      showToast(t("“{{term}}” sandığından silindi. 🗑️", { term }));
    } catch (err) {
      showToast(apiErrorMessage(err, t("Kelime silinemedi.")));
    } finally {
      setActionCard(null);
      setDeleteConfirmVisible(false);
    }
  };

  // Filtered Dictionary List from Supabase
  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cardsList.filter((w) => {
      const matchSearch =
        !q ||
        w.term.toLowerCase().includes(q) ||
        (w.translation && w.translation.toLowerCase().includes(q)) ||
        (w.example_sentence && w.example_sentence.toLowerCase().includes(q));

      const cardLevel = (w.cefr_level || 'A1').trim().toUpperCase();
      const matchLevel = !levelFilter || cardLevel === levelFilter.trim().toUpperCase();

      const cardPos = (w.part_of_speech || 'noun').trim().toLowerCase();
      const matchPos = !posFilter || cardPos === posFilter.trim().toLowerCase();

      const matchTag = !tagFilter || (w.tags ?? []).some((x) => x.toLowerCase() === tagFilter.toLowerCase());

      return matchSearch && matchLevel && matchPos && matchTag;
    });
  }, [cardsList, searchQuery, levelFilter, posFilter, tagFilter]);

  // Sandığım: the tab narrows the filtered list; "all" is grouped by first letter, the others by next review.
  const chestWords = useMemo(() => {
    if (chestTab === 'all') return filteredWords;
    if (chestTab === 'due') return filteredWords.filter((w) => daysUntil(w.next_review_date) <= 0);
    return filteredWords.filter((w) => memoryBucket(w) === chestTab);
  }, [filteredWords, chestTab]);
  const chestSections = useMemo(() => {
    if (chestTab !== 'all') {
      const sorted = [...chestWords].sort((a, b) => a.next_review_date.localeCompare(b.next_review_date));
      return sorted.length ? [{ title: '', data: sorted }] : [];
    }
    const groups = new Map<string, VocabCardOut[]>();
    [...chestWords]
      .sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }))
      .forEach((w) => {
        const ch = w.term.trim().charAt(0).toUpperCase();
        const key = /[A-Z]/.test(ch) ? ch : '#';
        groups.set(key, [...(groups.get(key) ?? []), w]);
      });
    return [...groups.entries()].map(([title, data]) => ({ title, data }));
  }, [chestWords, chestTab]);
  const dueTodayCount = useMemo(() => cardsList.filter((w) => daysUntil(w.next_review_date) <= 0).length, [cardsList]);

  const hasActiveFilters = Boolean(searchQuery || levelFilter || posFilter || tagFilter);

  const clearAllFilters = () => {
    setSearchQuery('');
    setLevelFilter(null);
    setPosFilter(null);
    setTagFilter(null);
  };

  // ---- Mode plumbing: hide the floating tab bar outside the dashboard, Android back returns to it ----
  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: mode === 'home' ? undefined : { display: 'none' } });
  }, [mode, navigation]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (mode !== 'home') {
          setMode('home');
          return true;
        }
        return false;
      });
      return () => {
        sub.remove();
      };
    }, [mode])
  );

  // Leaving the tab always puts it back on the dashboard.
  useFocusEffect(
    useCallback(() => {
      return () => setMode('home');
    }, [])
  );

  const resetSession = () => {
    setReviewedCount(0);
    setReviewError(null);
    setFlipped(false);
    setSessionGrades({ again: 0, good: 0, easy: 0 });
    setSessionMissed([]);
  };
  const startPractice = () => {
    resetSession();
    setMode('practice');
  };

  const startFreePractice = () => {
    resetSession();
    handleRestartPractice();
    setMode('practice');
  };

  /** The words the learner struggles with: their ease fell below the start (2.5) after "Tekrar" answers. */
  const hardCards = useMemo(() => cardsList.filter((c) => c.sm2_ease_factor < 2.3), [cardsList]);
  const startHardPractice = () => {
    if (!hardCards.length) return;
    resetSession();
    groupSessionRef.current = true;
    relearnIdsRef.current.clear();
    setQueue(hardCards);
    setMode('practice');
  };

  // What comes next on the path (the deck's last screen leads there, no dead end).
  const { progress: pathProgress } = usePathProgress();
  const [pathLevelId] = usePathLevel();
  const nextPathStep = useMemo(() => (pathProgress ? currentStep(pathLevel(pathLevelId), pathProgress) : null), [pathProgress, pathLevelId]);
  const goToNextPathStep = () => {
    setMode('home');
    requestOpenNextStep();
    navigation.navigate('Home');
  };
  const addedThisWeek = useMemo(() => {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return cardsList.filter((c) => c.created_at && new Date(c.created_at) >= monday).length;
  }, [cardsList]);

  // Today's deck: the first words waiting, shown as a fan of their pictures.
  const tomorrowCount = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return cardsList.filter((c) => c.next_review_date.slice(0, 10) === key).length;
  }, [cardsList]);
  // The week ahead: how many words come back on each of the next 7 days (shown when today's deck is done).
  const weekAhead = useMemo(() => {
    const days: { key: string; label: string; count: number }[] = [];
    for (let i = 1; i <= 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({ key, label: i === 1 ? t("Yarın") : d.toLocaleDateString(undefined, { weekday: 'short' }), count: 0 });
    }
    const at = new Map(days.map((d) => [d.key, d]));
    cardsList.forEach((c) => {
      const hit = at.get(c.next_review_date.slice(0, 10));
      if (hit) hit.count += 1;
    });
    return days;
  }, [cardsList]);
  const weekMax = Math.max(1, ...weekAhead.map((d) => d.count));
  // Memory map: how settled the words are (from the SM-2 interval).
  const memory = useMemo(() => {
    const m = { fresh: 0, learning: 0, settling: 0, solid: 0 };
    cardsList.forEach((c) => {
      if (c.sm2_repetitions === 0) m.fresh += 1;
      else if (c.sm2_interval_days < 7) m.learning += 1;
      else if (c.sm2_interval_days < 30) m.settling += 1;
      else m.solid += 1;
    });
    return m;
  }, [cardsList]);

  // ---------------------------------------------------------------- Dashboard
  const memoryParts = [
    { key: 'fresh', label: t("Yeni"), count: memory.fresh, color: VP.sky, soft: VP.skySoft, deep: VP.skyDeep },
    { key: 'learning', label: t("Öğreniliyor"), count: memory.learning, color: VP.coral, soft: VP.coralSoft, deep: VP.coralDeep },
    { key: 'settling', label: t("Oturuyor"), count: memory.settling, color: VP.sun, soft: VP.sunSoft, deep: VP.sunDeep },
    { key: 'solid', label: t("Kalıcı"), count: memory.solid, color: VP.mint, soft: VP.mintSoft, deep: VP.mintDeep },
  ];

  const { data: profile } = useQuery({ queryKey: ['me'], queryFn: () => api.get<ProfileOut>('/me') });
  const { data: isPro } = useQuery({ queryKey: ['isProUser'], queryFn: isProUser, staleTime: 60_000 });

  const recentCards = useMemo(
    () => [...cardsList].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')).slice(0, 10),
    [cardsList]
  );
  const solidShare = totalCardsInChest > 0 ? Math.round((memory.solid / totalCardsInChest) * 100) : 0;
  const openBucket = (bucket: MemoryBucket | 'all') => {
    setChestTab(bucket);
    setMode('collection');
  };

  const homeView = (
    <ScrollView contentContainerStyle={styles.v2Dash} showsVerticalScrollIndicator={false}>
      {/* Head: the tab's name, Pro and streak, search (opens the chest) and add */}
      <View style={styles.v3Head}>
        <Text style={styles.v2Title}>{t("Kelimeler")}</Text>
        <View style={styles.v3HeadRight}>
          {isPro === false ? (
            <Pressable
              onPress={() => {
                trackEvent('paywall_opened', { source: 'vocab_pro_pill' });
                navigation.navigate('Paywall');
              }}
              accessibilityRole="button"
              accessibilityLabel={t("Spekvia Pro")}
            >
              <LinearGradient colors={['#FFD15C', '#F5A300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.v2Pro}>
                <Text style={styles.v2ProText}>👑 PRO</Text>
              </LinearGradient>
            </Pressable>
          ) : null}
          <Pressable onPress={() => openBucket('all')} style={({ pressed }) => [styles.v3Round, pressed && { transform: [{ scale: 0.95 }] }]} accessibilityRole="button" accessibilityLabel={t("Sandığım")}>
            <Ionicons name="search" size={20} color={neutral.ink} />
          </Pressable>
          <Pressable onPress={openCreateModal} style={({ pressed }) => [styles.v3Round, styles.v3RoundInk, pressed && { transform: [{ scale: 0.95 }] }]} accessibilityRole="button" accessibilityLabel={t("Kelime Ekle")}>
            <Ionicons name="add" size={24} color={neutral.white} />
          </Pressable>
        </View>
      </View>

      {/* The chest in the middle, ringed by how settled the words are (a tap opens the chest) */}
      {(dueError && !dueCards) || (allError && !allCards) ? (
        <View style={styles.v3State}>
          <Ionicons name="cloud-offline-outline" size={34} color={VP.mintDeep} />
          <Text style={styles.v2DeckDone}>{t("Kelimelerin yüklenemedi")}</Text>
          <Text style={[styles.v2DeckSub, { textAlign: 'center' }]}>{t("Bağlantını kontrol edip tekrar dene.")}</Text>
          <Pressable
            onPress={() => {
              void refetchDueCards();
              void refetchAllCards();
            }}
            style={({ pressed }) => [styles.v2Start, { flex: 0, alignSelf: 'stretch', marginTop: 8 }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <Ionicons name="refresh" size={18} color={neutral.white} />
            <Text style={styles.v2StartText}>{t("Tekrar dene")}</Text>
          </Pressable>
        </View>
      ) : (dueLoading && !dueCards) || (allLoading && !allCards) ? (
        <View style={styles.v3State}>
          <MivoLoader size={72} />
        </View>
      ) : (
        <View style={styles.v3Hero}>
          <Pressable onPress={() => openBucket('all')} accessibilityRole="button" accessibilityLabel={`${t("Sandığım")}: ${t("{{count}} kelime", { count: totalCardsInChest })}`}>
            <MemoryRing parts={memoryParts} total={totalCardsInChest} size={232}>
              <Image source={vocabArt.emptyChest} style={styles.v3Chest} resizeMode="contain" />
            </MemoryRing>
          </Pressable>
          {totalCardsInChest > 0 ? (
            <>
              <Text style={styles.v3Count}>{t("{{count}} kelime", { count: totalCardsInChest })}</Text>
              <Text style={styles.v3CountSub}>
                {t("%{{n}} kalıcı", { n: solidShare })}
                {addedThisWeek > 0 ? ` · ${t("bu hafta +{{n}} kelime", { n: addedThisWeek })}` : ''}
              </Text>
              <View style={styles.v3Legend}>
                {memoryParts.map((part) => (
                  <Pressable key={part.key} onPress={() => openBucket(part.key as MemoryBucket)} hitSlop={6} style={styles.v3LegendItem} accessibilityRole="button">
                    <View style={[styles.v3Dot, { backgroundColor: part.color }]} />
                    <Text style={styles.v3LegendText}>
                      {part.label} <Text style={{ fontFamily: fonts.headingBold, color: part.deep }}>{part.count}</Text>
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.v3Count}>{t("İlk kelimeni ekle")}</Text>
              <Text style={styles.v3CountSub}>{t("Kütüphaneden seç ya da kendin yaz.")}</Text>
            </>
          )}
        </View>
      )}

      {/* Four things to do */}
      <View style={styles.v3Grid}>
        <ActionTile
          tint={VP.mintSoft}
          ink={VP.mintDeep}
          icon={<CardsIcon color={VP.mintDeep} />}
          title={t("Tekrar et")}
          sub={
            dueCount > 0
              ? t("{{n}} kart bugün", { n: dueCount })
              : hardCards.length > 0
                ? t("Zor kelimeler · {{n}}", { n: hardCards.length })
                : totalCardsInChest > 0
                  ? t("Bugünlük bitti 🎉")
                  : t("Önce kelime ekle")
          }
          badge={dueCount > 0 ? String(dueCount) : undefined}
          onPress={dueCount > 0 ? startPractice : hardCards.length > 0 ? startHardPractice : totalCardsInChest > 0 ? startFreePractice : () => navigation.navigate('VocabLibrary')}
        />
        <ActionTile
          tint={VP.skySoft}
          ink={VP.skyDeep}
          icon={<AddWordIcon color={VP.skyDeep} />}
          title={t("Kütüphane")}
          sub={t("900 kelimeden seç")}
          onPress={() => navigation.navigate('VocabLibrary')}
        />
        <ActionTile
          tint={VP.sunSoft}
          ink={VP.sunDeep}
          icon={<GameIcon color={VP.sunDeep} />}
          title={t("Kelime Odaları")}
          sub={t("Hafıza oyunu · 16 oda")}
          onPress={() => navigation.navigate('WordRooms')}
        />
        <ActionTile
          tint={VP.coralSoft}
          ink={VP.coralDeep}
          icon={<MicIcon color={VP.coralDeep} />}
          title={t("Telaffuz")}
          sub={t("Zorlandıkların")}
          onPress={() => navigation.navigate('MispronouncedWords')}
        />
      </View>

      {/* The latest words, a row of chips (a tap opens the chest) */}
      {recentCards.length > 0 ? (
        <View style={{ gap: 10 }}>
          <View style={styles.v3RowHead}>
            <Text style={styles.v3RowTitle}>{t("Son eklenenler")}</Text>
            <Pressable onPress={() => openBucket('all')} hitSlop={8} accessibilityRole="button">
              <Text style={styles.v3RowLink}>{t("Tümü")} ›</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 20 }} style={{ marginRight: -20 }}>
            {recentCards.map((c) => {
              const img = wordImage(c.term);
              return (
                <Pressable key={c.id} onPress={() => openBucket('all')} style={({ pressed }) => [styles.v3Chip, pressed && { opacity: 0.85 }]} accessibilityRole="button">
                  {img ? <Image source={img} style={styles.v3ChipImg} resizeMode="contain" /> : null}
                  <Text style={styles.v3ChipText} numberOfLines={1}>
                    {c.term}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </ScrollView>
  );

  // ---------------------------------------------------------------- Flashcard session (full screen)
  const practiceView = (
    <View style={styles.v2Practice}>
      <View style={styles.v2PracticeTop}>
        <Pressable onPress={() => setMode('home')} style={styles.v2Close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Kapat")}>
          <Ionicons name="close" size={20} color={neutral.ink} />
        </Pressable>
        <View style={styles.v2Segs}>
          {sessionTotal <= 20 ? (
            Array.from({ length: Math.max(1, sessionTotal) }, (_, k) => (
              <View key={k} style={[styles.v2Seg, { backgroundColor: k < reviewedCount ? tabColors.vocab.deep : k === reviewedCount ? neutral.ink : neutral.line }]} />
            ))
          ) : (
            <View style={[styles.v2Seg, { backgroundColor: neutral.line }]}>
              <View style={{ width: `${Math.max(4, sessionPct)}%`, height: '100%', borderRadius: 3, backgroundColor: tabColors.vocab.deep }} />
            </View>
          )}
        </View>
        <Text style={styles.v2Count}>
          {Math.min(reviewedCount + 1, sessionTotal)}/{sessionTotal}
        </Text>
        {currentCard ? (
          <Pressable onPress={() => setActionCard(currentCard)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Seçenekler")}>
            <Ionicons name="ellipsis-horizontal" size={20} color={neutral.faint} />
          </Pressable>
        ) : null}
      </View>

      {currentCard ? (
        <View style={styles.v2PracticeBody}>
          {isRelearning ? (
            <View style={styles.v2Relearn}>
              <Ionicons name="repeat" size={13} color="#B4402E" />
              <Text style={styles.v2RelearnText}>{t("Tekrar turu")}</Text>
            </View>
          ) : null}
          <FlashCard
            ref={cardRef}
            key={`${currentCard.id}-${reviewedCount}-${queue.length}`}
            card={currentCard}
            flipped={flipped}
            onFlip={() => setFlipped((f) => !f)}
            onGrade={handleGrade}
            onListen={(text) => pronounce(text)}
            listening={isPlaying}
          />
          {reviewError ? <Text style={styles.errorText}>{reviewError}</Text> : null}
          {!flipped ? (
            <View style={styles.v2Bottom}>
              <Pressable onPress={() => setFlipped(true)} style={({ pressed }) => [styles.v2Reveal, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
                <Text style={styles.v2RevealText}>{t("Anlamını gör")}</Text>
              </Pressable>
              <Text style={styles.v2Hint}>{t("ya da kartı çevirmek için dokun")}</Text>
            </View>
          ) : (
            <View style={styles.v2Bottom}>
              <View style={styles.v2Grades}>
                {(['again', 'good', 'easy'] as const).map((grade) => {
                  const look = GRADE_LOOK[grade];
                  const sub =
                    grade === 'again' ? t("Birazdan") : isRelearning ? formatIntervalLabel(1) : gradeForecastDays ? formatIntervalLabel(gradeForecastDays[grade]) : '';
                  return (
                    <Pressable
                      key={grade}
                      onPress={() => cardRef.current?.flyOut(grade)}
                      style={({ pressed }) => [styles.v2Grade, { backgroundColor: look.bg }, pressed && { transform: [{ scale: 0.97 }] }]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.v2GradeLabel, { color: look.ink }]}>{look.label()}</Text>
                      <Text style={[styles.v2GradeSub, { color: look.ink }]}>{sub}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.v2Hint}>{t("← sola kaydır: tekrar · sağa kaydır: bildim →")}</Text>
            </View>
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.v2Done} showsVerticalScrollIndicator={false}>
          <Image source={vocabArt.deckDone} style={styles.v2DoneArt} resizeMode="contain" />
          <Text style={styles.v2DoneTitle}>{reviewedCount > 0 ? t("Deste bitti!") : t("Bugün için planlı kart yok")}</Text>
          {reviewedCount > 0 ? (
            <Text style={styles.v2DoneSub}>
              {tomorrowCount > 0
                ? t("{{n}} kelimeyi tazeledin. Yarın {{m}} kelime seni bekliyor.", { n: reviewedCount, m: tomorrowCount })
                : t("{{n}} kelimeyi tazeledin.", { n: reviewedCount })}
            </Text>
          ) : null}
          {reviewedCount > 0 ? (
            <View style={styles.v2DoneStats}>
              {(['good', 'easy', 'again'] as const).map((grade) => {
                const look = GRADE_LOOK[grade];
                return (
                  <View key={grade} style={[styles.v2DoneStat, { backgroundColor: look.bg }]}>
                    <Text style={[styles.v2DoneStatLabel, { color: look.ink }]}>{look.label()}</Text>
                    <Text style={[styles.v2DoneStatNum, { color: look.ink }]}>{sessionGrades[grade]}</Text>
                  </View>
                );
              })}
            </View>
          ) : null}
          {sessionMissed.length > 0 ? (
            <View style={styles.v2DoneNote}>
              <Text style={styles.v2DoneNoteText}>{t("Bunlar yakında yine gelecek: {{words}}", { words: sessionMissed.slice(0, 4).join(', ') })}</Text>
            </View>
          ) : null}
          <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 12 }}>
            {nextPathStep ? (
              <Pressable onPress={goToNextPathStep} style={({ pressed }) => [styles.v2Next, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.v2NextKicker}>{t("Sıradaki")}</Text>
                  <Text style={styles.v2NextTitle} numberOfLines={1}>
                    {t("Bugünkü bölüm · {{title}}", { title: stepTitle(nextPathStep.step) })}
                  </Text>
                </View>
                <View style={styles.v2NextArrow}>
                  <Ionicons name="arrow-forward" size={20} color={neutral.ink} />
                </View>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setMode('home')} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }} accessibilityRole="button">
              <Text style={styles.v2BackText}>{t("Kelimelere dön")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );

  // ---------------------------------------------------------------- "Sandığım" (saved words, full screen)
  const collectionView = (
    <View style={styles.collectionRoot}>
      <ScreenHeader
        title={t("Sandığım")}
        subtitle={t("{{count}} kelime", { count: totalCardsInChest })}
        icon={vocabArt.emptyChest}
        onBack={() => setMode('home')}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {/* Gruplarım (tags and levels) lives here now, next to the word list */}
            <Pressable onPress={() => navigation.navigate('VocabDecks')} style={styles.groupsBtn} accessibilityRole="button" accessibilityLabel={t("Gruplarım")}>
              <Ionicons name="pricetags-outline" size={16} color={neutral.ink} />
              <Text style={styles.groupsBtnText}>{t("Gruplar")}</Text>
            </Pressable>
            <Pressable onPress={openCreateModal} style={styles.addCircle} accessibilityRole="button" accessibilityLabel={t("Kelime Ekle")}>
              <Ionicons name="add" size={22} color={neutral.white} />
            </Pressable>
          </View>
        }
      />
          <View style={styles.dictionaryContainer}>
            <View style={styles.chestTop}>
            <View style={styles.searchRow}>
              <View style={[styles.searchBarBox, { flex: 1, marginBottom: 0 }]}>
                <Ionicons name="search" size={18} color={colors.textMuted} />
                <TextInput
                  style={styles.searchBarInput}
                  placeholder={t("Kelime, anlam veya cümle ara...")}
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={() => setFiltersOpen((o) => !o)}
                style={[
                  styles.filterToggleBtn,
                  (filtersOpen || Boolean(levelFilter || posFilter)) && styles.filterToggleBtnActive,
                ]}
              >
                <Ionicons
                  name="options-outline"
                  size={20}
                  color={filtersOpen || levelFilter || posFilter ? neutral.white : colors.textMuted}
                />
                {levelFilter || posFilter ? (
                  <View style={styles.filterToggleDot} />
                ) : null}
              </Pressable>
            </View>

            {/* Memory tabs, in the home tiles' colours */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chestTabs} style={styles.chestTabsBar}>
              {(
                [
                  { id: 'all', label: t("Tümü"), count: cardsList.length, color: VP.ink },
                  { id: 'due', label: t("Bugün tekrar"), count: dueTodayCount, color: VP.coralDeep },
                  ...memoryParts.map((part) => ({ id: part.key, label: part.label, count: part.count, color: part.deep })),
                ] as { id: ChestTab; label: string; count: number; color: string }[]
              ).map((tab) => {
                const on = chestTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setChestTab(tab.id)}
                    style={[styles.chestTab, on && { backgroundColor: tab.color, borderColor: tab.color }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chestTabText, on && { color: neutral.white }]}>{tab.label}</Text>
                    <Text style={[styles.chestTabCount, on && { color: 'rgba(255,255,255,0.85)' }]}>{tab.count}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filtersOpen && (
              <View style={styles.filterPanel}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  {CEFR_LEVELS.map((lvl) => {
                    const count = cardsList.filter(
                      (w) => (w.cefr_level || 'A1').toUpperCase() === lvl
                    ).length;
                    const active = levelFilter === lvl;
                    return (
                      <Pressable
                        key={lvl}
                        onPress={() => setLevelFilter(active ? null : lvl)}
                        style={[styles.levelFilterChip, active && styles.levelFilterChipActive]}
                      >
                        <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                          {lvl}
                          {count > 0 ? ` (${count})` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  {POS_OPTIONS.map((pos) => {
                    const count = cardsList.filter(
                      (w) => (w.part_of_speech || 'noun').toLowerCase() === pos.id
                    ).length;
                    const active = posFilter === pos.id;
                    return (
                      <Pressable
                        key={pos.id}
                        onPress={() => setPosFilter(active ? null : pos.id)}
                        style={[
                          styles.posFilterChip,
                          active && { backgroundColor: pos.color, borderColor: pos.color },
                        ]}
                      >
                        <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                          {pos.label}
                          {count > 0 ? ` (${count})` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {allTags.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                    {allTags.map((tag) => {
                      const active = tagFilter?.toLowerCase() === tag.toLowerCase();
                      return (
                        <Pressable key={tag} onPress={() => setTagFilter(active ? null : tag)} style={[styles.levelFilterChip, active && styles.levelFilterChipActive]}>
                          <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>#{tag}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
              </View>
            )}

            {tagFilter ? (
              <Pressable onPress={() => setTagFilter(null)} style={styles.tagFilterPill} accessibilityRole="button">
                <Text style={styles.tagFilterPillText}>#{tagFilter}</Text>
                <Ionicons name="close" size={14} color={colors.brand} />
              </Pressable>
            ) : null}

            {hasActiveFilters ? (
              <View style={styles.activeFilterSummaryBar}>
                <Text style={styles.activeFilterSummaryText}>
                  {t("{{length}} / {{length2}} kelime gösteriliyor", { length: filteredWords.length, length2: cardsList.length })}
                </Text>
                <Pressable onPress={clearAllFilters} hitSlop={8}>
                  <Text style={styles.clearAllFiltersLink}>{t("Temizle ✕")}</Text>
                </Pressable>
              </View>
            ) : null}
            </View>

            {/* The words: one slim row each; a tap opens everything else in the sheet */}
            {allLoading && !allCards ? (
              <MivoLoader size={90} label={t("Kelimelerin yükleniyor…")} style={styles.dictEmptyBlock} />
            ) : chestSections.length > 0 ? (
              <SectionList
                sections={chestSections}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.chestList}
                stickySectionHeadersEnabled
                initialNumToRender={20}
                renderSectionHeader={({ section }) =>
                  section.title ? (
                    <View style={styles.letterHead}>
                      <Text style={styles.letterHeadText}>{section.title}</Text>
                    </View>
                  ) : null
                }
                renderItem={({ item, index, section }) => {
                  const posItem = POS_OPTIONS.find((p) => p.id === (item.part_of_speech || 'noun').toLowerCase()) ?? POS_OPTIONS[0];
                  const first = index === 0;
                  const last = index === section.data.length - 1;
                  return (
                    <Pressable
                      onPress={() => setActionCard(item)}
                      style={({ pressed }) => [styles.wordRow, first && styles.wordRowFirst, last && styles.wordRowLast, pressed && { backgroundColor: '#F7F3EC' }]}
                      accessibilityRole="button"
                    >
                      <View style={[styles.wordDot, { backgroundColor: posItem.color }]} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.wordTerm} numberOfLines={1}>
                          {item.term}
                          <Text style={styles.wordMeaning}>{item.translation ? `  ${item.translation}` : ''}</Text>
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#C8BFB0" />
                      {!last ? <View style={styles.wordDivider} /> : null}
                    </Pressable>
                  );
                }}
              />
            ) : (
              <View style={styles.dictEmptyBlock}>
                <Ionicons name="search-outline" size={32} color={colors.textMuted} />
                <Text style={styles.dictEmptyText}>
                  {hasActiveFilters || chestTab !== 'all' ? t("Seçtiğin filtrelere uygun kelime bulunamadı.") : t("Henüz kelime eklemedin.")}
                </Text>
                {hasActiveFilters || chestTab !== 'all' ? (
                  <Button
                    label={t("Tüm Filtreleri Temizle")}
                    variant="ghost"
                    onPress={() => {
                      clearAllFilters();
                      setChestTab('all');
                    }}
                    style={{ marginTop: 8 }}
                  />
                ) : null}
              </View>
            )}
          </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {mode === 'home' ? homeView : mode === 'practice' ? practiceView : collectionView}

      {/* ======================================================== */}
      {/* ✍️ MODAL: KELİME EKLE & DÜZENLE                         */}
      {/* ======================================================== */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        // Drawn under the system bars so the keyboard handling inside the sheet measures the real screen (Android).
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setModalVisible(false)} accessibilityLabel={t("Kapat")} />
          <View
            style={[
              styles.addSheet,
              { maxHeight: windowHeight - keyboardHeight - insets.top - 16, paddingBottom: keyboardHeight ? 14 : Math.max(insets.bottom, 12) + 12 },
            ]}
          >
            <View style={styles.modalGrab} />
            <View style={styles.addHead}>
              <Text style={styles.addTitle}>{editingCardId ? t("Kelimeyi Düzenle") : t("Yeni Kelime Ekle")}</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={12} style={styles.closeModalButton} accessibilityRole="button" accessibilityLabel={t("Kapat")}>
                <Ionicons name="close" size={20} color={neutral.ink} />
              </Pressable>
            </View>

            <ScrollView ref={formScrollRef} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View>
                <TextInput
                  ref={termInputRef}
                  style={[styles.addInputBig, focusedInput === 'term' && styles.addInputFocused, termError && styles.textInputError]}
                  onFocus={() => setFocusedInput('term')}
                  onBlur={() => setFocusedInput(null)}
                  placeholder={t("İngilizce kelime veya kalıp")}
                  placeholderTextColor="#9A9AA0"
                  value={formTerm}
                  onChangeText={(text) => {
                    setFormTerm(text);
                    if (text.trim()) setTermError(false);
                  }}
                  autoCapitalize="none"
                  autoFocus={!editingCardId}
                  returnKeyType="next"
                />
                {termError ? (
                  <View style={styles.fieldErrorRow}>
                    <Ionicons name="alert-circle" size={15} color="#E11D48" />
                    <Text style={styles.fieldErrorText}>{t("Kaydetmek için İngilizce kelimeyi yaz.")}</Text>
                  </View>
                ) : null}
              </View>
              <TextInput
                style={[styles.addInput, focusedInput === 'meaning' && styles.addInputFocused]}
                onFocus={() => setFocusedInput('meaning')}
                onBlur={() => setFocusedInput(null)}
                placeholder={t("Anlamı (isteğe bağlı)")}
                placeholderTextColor="#9A9AA0"
                value={formTranslation}
                onChangeText={setFormTranslation}
                returnKeyType="done"
              />

              <Pressable onPress={() => setFormMore((v) => !v)} style={styles.addMore} accessibilityRole="button">
                <Text style={styles.addMoreText}>{formMore ? t("Daha az") : t("Daha fazla: seviye, tür, cümle, etiket")}</Text>
                <Ionicons name={formMore ? 'chevron-up' : 'chevron-down'} size={16} color={neutral.muted} />
              </Pressable>

              {formMore ? (
                <View style={{ gap: 12 }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.addChips} keyboardShouldPersistTaps="handled">
                    {CEFR_LEVELS.map((lvl) => (
                      <Pressable key={lvl} onPress={() => setFormLevel(lvl)} style={[styles.addChip, formLevel === lvl && styles.addChipOn]}>
                        <Text style={[styles.addChipText, formLevel === lvl && styles.addChipTextOn]}>{lvl}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.addChips} keyboardShouldPersistTaps="handled">
                    {POS_OPTIONS.map((pos) => (
                      <Pressable key={pos.id} onPress={() => setFormPos(pos.id)} style={[styles.addChip, formPos === pos.id && styles.addChipOn]}>
                        <Text style={[styles.addChipText, formPos === pos.id && styles.addChipTextOn]}>{pos.label}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <TextInput
                    style={[styles.addInput, { minHeight: 64, textAlignVertical: 'top' }, focusedInput === 'example' && styles.addInputFocused]}
                    onFocus={() => setFocusedInput('example')}
                    onBlur={() => setFocusedInput(null)}
                    placeholder={t("Örnek cümle (isteğe bağlı)")}
                    placeholderTextColor="#9A9AA0"
                    value={formExample}
                    onChangeText={setFormExample}
                    multiline
                  />
                  {allTags.length > 0 || formTags.length > 0 ? (
                    <View style={styles.formTagWrap}>
                      {[...allTags, ...formTags.filter((x) => !allTags.some((y) => y.toLowerCase() === x.toLowerCase()))].map((tag) => {
                        const on = hasFormTag(tag);
                        return (
                          <Pressable key={tag} onPress={() => toggleFormTag(tag)} style={[styles.addChip, on && styles.addChipOn]}>
                            <Text style={[styles.addChipText, on && styles.addChipTextOn]}>{tag}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                  <View style={styles.formTagNewRow}>
                    <TextInput
                      style={[styles.addInput, { flex: 1 }, focusedInput === 'tag' && styles.addInputFocused]}
                      onFocus={() => setFocusedInput('tag')}
                      onBlur={() => setFocusedInput(null)}
                      placeholder={t("Yeni etiket: Seyahat, İş…")}
                      placeholderTextColor="#9A9AA0"
                      value={newTagDraft}
                      onChangeText={setNewTagDraft}
                      onSubmitEditing={addFormTag}
                      maxLength={40}
                      returnKeyType="done"
                    />
                    <Pressable onPress={addFormTag} disabled={!newTagDraft.trim()} style={[styles.addTagBtn, !newTagDraft.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel={t("Ekle")}>
                      <Ionicons name="add" size={22} color={neutral.white} />
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {formError ? (
                <View style={styles.formErrorBox}>
                  <Ionicons name="alert-circle" size={18} color="#E11D48" />
                  <Text style={styles.formErrorText}>{formError}</Text>
                </View>
              ) : null}
            </ScrollView>

            {/* The save button stays under the fields, always above the keyboard */}
            <Pressable
              onPress={handleSaveWord}
              disabled={isSaving}
              style={({ pressed }) => [styles.addSave, isSaving && { opacity: 0.6 }, pressed && { transform: [{ scale: 0.98 }] }]}
              accessibilityRole="button"
            >
              <Text style={styles.addSaveText}>{isSaving ? t("Kaydediliyor...") : editingCardId ? t("Güncelle") : t("Sandığıma Kaydet")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 📌 ACTION SHEET MODAL: UZUN BASINCA AÇILAN MENÜ         */}
      {/* ======================================================== */}
      <Modal
        visible={Boolean(actionCard && !deleteConfirmVisible)}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setActionCard(null)}
      >
        <Pressable
          style={styles.actionSheetOverlay}
          onPress={() => setActionCard(null)}
        >
          <View style={styles.actionSheetCard}>
            {/* Header info */}
            <View style={styles.actionSheetHeader}>
              <View style={styles.sheetTermRow}>
                <Text style={[styles.actionSheetWordTitle, { flex: 1 }]} numberOfLines={2}>
                  {actionCard?.term}
                </Text>
                {actionCard ? (
                  <Pressable onPress={() => pronounce(actionCard.term)} hitSlop={8} style={styles.sheetListen} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
                    <Ionicons name="volume-high" size={18} color={VP.ink} />
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.actionSheetWordSub}>{actionCard?.translation || t("Anlam eklenmemiş")}</Text>
              {actionCard?.example_sentence ? <Text style={styles.sheetExample}>“{actionCard.example_sentence}”</Text> : null}
              {actionCard ? (
                <View style={styles.sheetBadges}>
                  <View style={styles.dictLevelPill}>
                    <Text style={styles.dictLevelPillText}>{actionCard.cefr_level || 'A1'}</Text>
                  </View>
                  {(() => {
                    const pos = POS_OPTIONS.find((p) => p.id === (actionCard.part_of_speech || 'noun').toLowerCase()) ?? POS_OPTIONS[0];
                    return (
                      <View style={[styles.dictPosPill, { backgroundColor: `${pos.color}15` }]}>
                        <Text style={[styles.dictPosPillText, { color: pos.color }]}>{pos.label}</Text>
                      </View>
                    );
                  })()}
                  {(actionCard.tags ?? []).slice(0, 3).map((tag) => (
                    <View key={tag} style={styles.dictTagPill}>
                      <Text style={styles.dictTagPillText} numberOfLines={1}>
                        #{tag}
                      </Text>
                    </View>
                  ))}
                  <Text style={styles.dictDueText}>{formatDueLabel(actionCard.next_review_date)}</Text>
                </View>
              ) : null}
            </View>

            {/* Edit Option */}
            <Pressable
              style={styles.actionSheetRow}
              onPress={() => actionCard && openEditModal(actionCard)}
            >
              <View style={styles.actionIconBox3D}>
                <Image
                  source={stateImages.editPencil}
                  style={styles.actionIconImage3D}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionRowTitle}>{t("Kelimeyi Düzenle")}</Text>
                <Text style={styles.actionRowSub}>{t("Seviye, tür, anlam veya cümleyi değiştir")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.actionDivider} />

            {/* Tags */}
            <Pressable
              style={styles.actionSheetRow}
              onPress={() => {
                setTagSheetCard(actionCard);
                setActionCard(null);
              }}
            >
              <View style={[styles.actionIconBox3D, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="pricetags" size={22} color={colors.brand} />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionRowTitle}>{t("Etiketle")}</Text>
                <Text style={styles.actionRowSub}>
                  {actionCard?.tags?.length ? actionCard.tags.join(', ') : t("Seyahat, İş gibi gruplara ekle")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <View style={styles.actionDivider} />

            {/* Delete Option */}
            <Pressable
              style={styles.actionSheetRow}
              onPress={() => setDeleteConfirmVisible(true)}
            >
              <View style={styles.actionIconBox3D}>
                <Image
                  source={stateImages.trashDelete}
                  style={styles.actionIconImage3D}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={[styles.actionRowTitle, { color: '#EF4444' }]}>{t("Kelimeyi Sil")}</Text>
                <Text style={styles.actionRowSub}>{t("Bu kelimeyi sandığından tamamen kaldır")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            {/* Cancel Button */}
            <Pressable
              style={styles.actionCancelButton}
              onPress={() => setActionCard(null)}
            >
              <Text style={styles.actionCancelButtonText}>{t("Vazgeç")}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <TagSheet
        visible={Boolean(tagSheetCard)}
        term={tagSheetCard?.term ?? ''}
        initial={tagSheetCard?.tags ?? []}
        allTags={allTags}
        saving={savingTags}
        error={tagError}
        onSave={handleSaveTags}
        onClose={() => {
          setTagSheetCard(null);
          setTagError(null);
        }}
      />

      {/* ======================================================== */}
      {/* ⚠️ DELETE CONFIRMATION MODAL                            */}
      {/* ======================================================== */}
      <Modal
        visible={deleteConfirmVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setDeleteConfirmVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIconWrap3D}>
              <Image
                source={stateImages.trashDelete}
                style={styles.confirmImage3D}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.confirmTitle}>{t("Kelimeyi Sil?")}</Text>
            <Text style={styles.confirmDesc}>
              {t("“{{term}}” kelimesini kelime sandığından silmek istediğine emin misin? Bu işlem geri alınamaz.", { term: actionCard?.term ?? '' })}</Text>

            <View style={styles.confirmActionsRow}>
              <Pressable
                style={styles.confirmCancelBtn}
                onPress={() => setDeleteConfirmVisible(false)}
              >
                <Text style={styles.confirmCancelText}>{t("Vazgeç")}</Text>
              </Pressable>

              <Pressable
                style={styles.confirmDeleteBtn}
                onPress={() =>
                  actionCard && handleDeleteWord(actionCard.id, actionCard.term)
                }
              >
                <Text style={styles.confirmDeleteText}>{t("Evet, Sil")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {toast && <Toast message={toast} />}
    </SafeAreaView>
  );
}

/** The chest's ring: one arc per memory step (new, learning, settling, solid), sized by its share of the words. */
function MemoryRing({ parts, total, size, children }: { parts: { key: string; count: number; color: string }[]; total: number; size: number; children: React.ReactNode }) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 0 && parts.filter((p) => p.count > 0).length > 1 ? 7 : 0;
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#F1EEF4" strokeWidth={stroke} fill="none" />
        {total > 0
          ? parts.map((p) => {
              if (p.count === 0) return null;
              const len = (p.count / total) * c;
              const arc = (
                <Circle
                  key={p.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={p.color}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${Math.max(0.1, len - gap)} ${c}`}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
              offset += len;
              return arc;
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}

/** One of the four things to do under the chest: a soft colour, a two-tone icon on white, title and a short line. */
function ActionTile({ tint, ink, icon, title, sub, badge, onPress }: { tint: string; ink: string; icon: React.ReactNode; title: string; sub: string; badge?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.v3Tile, { backgroundColor: tint }, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`}>
      <View style={styles.v3TileTop}>
        <View style={styles.v3TileIcon}>{icon}</View>
        {badge ? (
          <View style={[styles.v3Badge, { backgroundColor: ink }]}>
            <Text style={styles.v3BadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View>
        <Text style={styles.v3TileTitle}>{title}</Text>
        <Text style={styles.v3TileSub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

/** A round shortcut with its 3D icon and a short label underneath. */
/** One tool card of the 2×2 grid: its picture on a soft tint, the name and one line on what it is. */
function Shortcut({ icon, tint, label, sub, onPress }: { icon: number; tint: string; label: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.shortcut, pressed && styles.shortcutPressed]} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.shortcutArt, { backgroundColor: tint }]}>
        <Image source={icon} style={styles.shortcutImage} resizeMode="contain" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {label}
        </Text>
        <Text style={styles.shortcutSub} numberOfLines={2}>
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

/** The warm floor shared with the home, the lessons and the profile. */
const FLOOR = VP.floor;

const styles = StyleSheet.create({
  addSheet: { backgroundColor: neutral.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, gap: 12 },
  addHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: neutral.ink },
  addInputBig: { height: 58, borderRadius: 18, paddingHorizontal: 16, backgroundColor: neutral.surfaceAlt, fontFamily: fonts.headingBold, fontSize: 20, color: neutral.ink, borderWidth: 1.5, borderColor: 'transparent' },
  addInput: { minHeight: 50, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: neutral.surfaceAlt, fontFamily: fonts.bodyMedium, fontSize: 15, color: neutral.ink, borderWidth: 1.5, borderColor: 'transparent' },
  addInputFocused: { borderColor: neutral.ink, backgroundColor: neutral.white },
  addMore: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  addMoreText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: neutral.muted },
  addChips: { gap: 6, paddingRight: 4 },
  addChip: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: neutral.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  addChipOn: { backgroundColor: neutral.ink },
  addChipText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: neutral.ink },
  addChipTextOn: { color: neutral.white },
  addTagBtn: { width: 50, height: 50, borderRadius: 16, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  addSave: { height: 56, borderRadius: 28, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  addSaveText: { fontFamily: fonts.headingBold, fontSize: 16, color: neutral.white },
  groupsBtn: { height: 38, paddingHorizontal: 12, borderRadius: 19, backgroundColor: neutral.white, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#E6E6EA' },
  groupsBtnText: { fontFamily: fonts.headingBold, fontSize: 13, color: neutral.ink },
  v2Dash: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 126, gap: 18, backgroundColor: neutral.white },
  v3Head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  v3HeadRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  v3Round: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F3F2F5', alignItems: 'center', justifyContent: 'center' },
  v3RoundInk: { backgroundColor: neutral.ink },
  v3State: { minHeight: 280, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 20 },
  v3Hero: { alignItems: 'center', paddingTop: 6 },
  v3Chest: { width: 150, height: 150, marginTop: -8 },
  v3Count: { fontFamily: fonts.headingBold, fontSize: 24, letterSpacing: -0.4, color: neutral.ink, marginTop: 10 },
  v3CountSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: neutral.muted, marginTop: 2 },
  v3Legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 6, marginTop: 12 },
  v3LegendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  v3Dot: { width: 9, height: 9, borderRadius: 5 },
  v3LegendText: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#5B6478' },
  v3Grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  v3Tile: { width: '48%', flexGrow: 1, height: 128, borderRadius: 24, padding: 14, justifyContent: 'space-between' },
  v3TileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  v3TileIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  v3Badge: { minWidth: 26, height: 26, paddingHorizontal: 8, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  v3BadgeText: { fontFamily: fonts.headingBold, fontSize: 13, color: '#FFFFFF' },
  v3TileTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: neutral.ink },
  v3TileSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#5B6478', marginTop: 1 },
  v3RowHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  v3RowTitle: { fontFamily: fonts.headingBold, fontSize: 17, color: neutral.ink },
  v3RowLink: { fontFamily: fonts.headingBold, fontSize: 13.5, color: '#7A5AF0' },
  v3Chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingLeft: 6, paddingRight: 14, borderRadius: 21, backgroundColor: '#FAFAFB', borderWidth: 1, borderColor: '#F0ECE6' },
  v3ChipImg: { width: 30, height: 30 },
  v3ChipText: { fontFamily: fonts.headingBold, fontSize: 14, color: neutral.ink, maxWidth: 140 },
  v2Head: { gap: 10 },
  v2TitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  v2Title: { fontFamily: fonts.headingBold, fontSize: 28, letterSpacing: -0.6, color: neutral.ink },
  v2Kicker: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.8, color: neutral.muted, textTransform: 'uppercase' },
  v2Chips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  v2Pro: { height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  v2ProText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#5A3A00' },
  v2Chip: { height: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: neutral.white, flexDirection: 'row', alignItems: 'center', gap: 4 },
  v2ChipText: { fontFamily: fonts.headingBold, fontSize: 14, color: neutral.ink },
  v2Add: { width: 40, height: 40, borderRadius: 20, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  v2Deck: { borderRadius: 28, backgroundColor: tabColors.vocab.tint, padding: 20, gap: 18 },
  v2DeckLoading: { minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: 6 },
  v2DeckTop: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 130 },
  v2DeckKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1.2, color: '#1F8A57', textTransform: 'uppercase' },
  v2DeckNum: { fontFamily: fonts.headingBold, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: neutral.ink },
  v2DeckDone: { fontFamily: fonts.headingBold, fontSize: 24, lineHeight: 29, color: neutral.ink },
  v2DeckSub: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#3C6B52' },
  v2DeckArt: { width: 120, height: 120 },
  v2DeckActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  v2Start: { flex: 1, minWidth: 0, height: 56, paddingHorizontal: 16, borderRadius: 28, backgroundColor: neutral.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  v2StartText: { flexShrink: 1, fontFamily: fonts.headingBold, fontSize: 16, color: neutral.white },
  v2Hard: { height: 56, minWidth: 64, paddingHorizontal: 14, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  v2ChestCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22, backgroundColor: neutral.white },
  v2ChestArt: { width: 44, height: 44 },
  v2ChestSearch: { width: 40, height: 40, borderRadius: 20, backgroundColor: neutral.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  v2HardText: { fontFamily: fonts.headingBold, fontSize: 13, color: neutral.ink },
  v2Doors: { flexDirection: 'row', gap: 10 },
  v2Door: { flex: 1, height: 128, borderRadius: 24, backgroundColor: neutral.white, padding: 14, justifyContent: 'space-between' },
  v2DoorPressed: { transform: [{ scale: 0.97 }] },
  v2DoorArt: { width: 46, height: 46 },
  v2DoorTitle: { fontFamily: fonts.headingBold, fontSize: 15, color: neutral.ink },
  v2DoorSub: { fontFamily: fonts.bodyMedium, fontSize: 12, color: neutral.muted },
  v2Memory: { borderRadius: 24, backgroundColor: neutral.white, padding: 16, gap: 12 },
  v2MemoryHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  v2MemoryTitle: { fontFamily: fonts.headingBold, fontSize: 15, color: neutral.ink },
  v2MemorySub: { fontFamily: fonts.bodyMedium, fontSize: 12, color: neutral.muted },
  v2Bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 3, backgroundColor: '#F0F0F2' },
  v2MemoryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  v2MemoryLabel: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: neutral.muted },
  v2Link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0F0F2' },
  v2LinkText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 13, color: neutral.muted },
  v2Practice: { flex: 1, backgroundColor: neutral.surfaceAlt },
  v2PracticeTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  v2Close: { width: 40, height: 40, borderRadius: 20, backgroundColor: neutral.white, alignItems: 'center', justifyContent: 'center' },
  v2Segs: { flex: 1, flexDirection: 'row', gap: 3 },
  v2Seg: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  v2Count: { fontFamily: fonts.headingBold, fontSize: 13, color: neutral.muted },
  v2PracticeBody: { flex: 1, paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  v2Relearn: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#FFE0DA' },
  v2RelearnText: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: '#B4402E' },
  v2Bottom: { gap: 10, alignItems: 'center', paddingTop: 6 },
  v2Reveal: { alignSelf: 'stretch', height: 56, borderRadius: 28, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  v2RevealText: { fontFamily: fonts.headingBold, fontSize: 16, color: neutral.white },
  v2Hint: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: neutral.faint, textAlign: 'center' },
  v2Grades: { alignSelf: 'stretch', flexDirection: 'row', gap: 8 },
  v2Grade: { flex: 1, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 2 },
  v2GradeLabel: { fontFamily: fonts.headingBold, fontSize: 15 },
  v2GradeSub: { fontFamily: fonts.bodyMedium, fontSize: 11.5, opacity: 0.8 },
  v2Done: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 30, paddingBottom: 40, gap: 10 },
  v2DoneArt: { width: 200, height: 200 },
  v2DoneTitle: { fontFamily: fonts.headingBold, fontSize: 28, letterSpacing: -0.6, color: neutral.ink, textAlign: 'center' },
  v2DoneSub: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: neutral.muted, textAlign: 'center' },
  v2DoneStats: { alignSelf: 'stretch', flexDirection: 'row', gap: 8, marginTop: 14 },
  v2DoneStat: { flex: 1, padding: 14, borderRadius: 20, gap: 2 },
  v2DoneStatLabel: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  v2DoneStatNum: { fontFamily: fonts.headingBold, fontSize: 24 },
  v2DoneNote: { alignSelf: 'stretch', padding: 14, borderRadius: 18, backgroundColor: neutral.white },
  v2DoneNoteText: { fontFamily: fonts.headingSemiBold, fontSize: 14, lineHeight: 20, color: neutral.ink },
  v2Next: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingLeft: 20, paddingRight: 12, paddingVertical: 12, borderRadius: 36, backgroundColor: neutral.ink },
  v2NextKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 0.8, color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' },
  v2NextTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: neutral.white, marginTop: 2 },
  v2NextArrow: { width: 48, height: 48, borderRadius: 24, backgroundColor: neutral.white, alignItems: 'center', justifyContent: 'center' },
  v2BackText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: neutral.faint },
  chestTop: { flexShrink: 0, gap: 10, paddingBottom: 6 },
  chestTabsBar: { flexGrow: 0, flexShrink: 0, height: 38 },
  chestTabs: { gap: 8, alignItems: 'center', paddingRight: 8 },
  chestList: { paddingTop: 4, paddingBottom: 40 },
  chestTab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 13, borderRadius: 999, backgroundColor: neutral.white, borderWidth: 1.5, borderColor: VP.line },
  chestTabText: { fontFamily: fonts.headingBold, fontSize: 13, color: VP.ink },
  chestTabCount: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: VP.inkSoft },
  letterHead: { backgroundColor: FLOOR, paddingTop: 10, paddingBottom: 6, paddingHorizontal: 4 },
  letterHeadText: { fontFamily: fonts.headingBold, fontSize: 13, letterSpacing: 1, color: VP.coralDeep },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, backgroundColor: neutral.white, borderLeftWidth: 1, borderRightWidth: 1, borderColor: VP.line },
  wordRowFirst: { borderTopWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  wordRowLast: { borderBottomWidth: 1, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  wordDivider: { position: 'absolute', left: 34, right: 0, bottom: 0, height: 1, backgroundColor: '#F1EDE6' },
  wordDot: { width: 9, height: 9, borderRadius: 5 },
  wordTerm: { fontFamily: fonts.headingBold, fontSize: 15.5, color: VP.ink },
  wordMeaning: { fontFamily: fonts.bodyMedium, fontSize: 14, color: VP.inkSoft },
  wordDue: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: VP.inkSoft },
  wordDueNow: { color: VP.coralDeep },
  sheetTermRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetListen: { width: 38, height: 38, borderRadius: 19, backgroundColor: VP.skySoft, alignItems: 'center', justifyContent: 'center' },
  sheetExample: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: VP.inkSoft, fontStyle: 'italic', marginTop: 6 },
  sheetBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 },
  textInputError: { borderColor: colors.error, backgroundColor: '#FFF1F2' },
  fieldErrorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  fieldErrorText: { fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: '#E11D48' },
  formErrorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF1F2', borderRadius: 14, padding: 12, marginBottom: 12 },
  formErrorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#9F1239' },
  dash: { flexGrow: 1, paddingHorizontal: spacing.md, paddingTop: 6, paddingBottom: 96, gap: 11 },
  dashHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  streakChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 38, paddingHorizontal: 11, borderRadius: 19, backgroundColor: neutral.white, borderWidth: 1, borderColor: '#E2E8F0' },
  streakChipText: { fontFamily: fonts.headingBold, fontSize: 15, color: colors.textHeading },
  proPill: { height: 38, paddingHorizontal: 12, borderRadius: 19, justifyContent: 'center', backgroundColor: '#FDE68A', borderWidth: 1.5, borderColor: colors.warning },
  proPillOn: { backgroundColor: '#FFF7D6' },
  proPillText: { fontFamily: fonts.headingBold, fontSize: 12.5, color: '#92400E', letterSpacing: 0.4 },
  dashTitle: { fontFamily: fonts.headingBold, fontSize: 26, color: colors.textHeading },
  dashAdd: { width: 38, height: 38, borderRadius: 19, backgroundColor: VP.ink, alignItems: 'center', justifyContent: 'center' },
  dashSearch: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: neutral.white, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: VP.line },
  chestCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: neutral.white, borderRadius: 18, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, borderWidth: 1, borderColor: VP.line },
  chestArt: { width: 44, height: 44, borderRadius: 14, backgroundColor: VP.sunSoft, alignItems: 'center', justifyContent: 'center' },
  chestImg: { width: 38, height: 38 },
  chestTitle: { fontFamily: fonts.headingBold, fontSize: 15.5, color: VP.ink },
  chestSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: VP.inkSoft, marginTop: 1 },
  chestSearch: { width: 36, height: 36, borderRadius: 18, backgroundColor: VP.floor, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: VP.line },
  dashSearchText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14.5, color: colors.textMuted },

  deckCard: { borderRadius: 24, padding: 14, backgroundColor: VP.card, borderWidth: 1, borderColor: VP.line, gap: 10, overflow: 'hidden' },
  deckKicker: { fontFamily: fonts.headingBold, fontSize: 11, letterSpacing: 1.2, color: VP.coralDeep },
  deckNumber: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, color: VP.ink, marginTop: 4 },
  deckDoneTitle: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 25, color: VP.ink, marginTop: 4 },
  deckLine: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: VP.inkSoft, marginTop: 2, marginBottom: 9 },
  deckArt: { width: 100, height: 100 },
  inkBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: VP.ink, borderRadius: radii.pill, paddingVertical: 10, paddingHorizontal: 18 },
  inkBtnText: { fontFamily: fonts.headingBold, fontSize: 14, letterSpacing: 0.4, color: neutral.white },
  lineBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radii.pill, paddingVertical: 9, paddingHorizontal: 14, borderWidth: 1.5, borderColor: VP.line, backgroundColor: VP.floor },
  lineBtnText: { fontFamily: fonts.headingBold, fontSize: 13, color: VP.ink },
  week: { flexDirection: 'row', gap: 6, paddingTop: 9, borderTopWidth: 1, borderTopColor: VP.line },
  weekDay: { flex: 1, alignItems: 'center', gap: 3 },
  weekCount: { fontFamily: fonts.headingBold, fontSize: 12.5, color: VP.ink },
  weekTrack: { width: 10, height: 24, borderRadius: 5, backgroundColor: '#F3EEE6', justifyContent: 'flex-end', overflow: 'hidden' },
  weekFill: { width: '100%', borderRadius: 5 },
  weekLabel: { fontFamily: fonts.headingSemiBold, fontSize: 10.5, color: VP.inkSoft },
  memoryTiles: { flexDirection: 'row', gap: 8 },
  memoryTile: { flex: 1, borderRadius: 14, paddingVertical: 7, paddingHorizontal: 8, gap: 1 },
  memoryNum: { fontFamily: fonts.headingBold, fontSize: 19, lineHeight: 23 },
  memoryLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  memoryLabel: { flexShrink: 1, fontFamily: fonts.headingSemiBold, fontSize: 11, color: VP.ink },
  dashHero: { borderRadius: 26, padding: 18, overflow: 'hidden' },
  dashHeroLoading: { alignItems: 'center', paddingVertical: 24 },
  dashHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dashHeroText: { flex: 1, alignItems: 'flex-start' },
  dashHeroKicker: { fontFamily: fonts.headingBold, fontSize: 11, letterSpacing: 1, color: '#C7D2FE' },
  dashHeroNumber: { fontFamily: fonts.headingBold, fontSize: 30, lineHeight: 36, color: neutral.white, marginTop: 6 },
  dashHeroLine: { fontFamily: fonts.headingSemiBold, fontSize: 13.5, color: '#E0E7FF', marginTop: 2, marginBottom: 12 },
  dashHeroDone: { fontFamily: fonts.headingBold, fontSize: 22, lineHeight: 28, color: neutral.white, marginTop: 6 },
  fan: { width: 112, height: 96, alignItems: 'center', justifyContent: 'center' },
  fanCard: {
    position: 'absolute',
    width: 60,
    height: 76,
    borderRadius: 12,
    backgroundColor: neutral.white,
    borderWidth: 1.5,
    borderColor: VP.line,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    overflow: 'hidden',
    shadowColor: VP.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  fanImage: { width: 52, height: 52, borderRadius: 9 },
  fanWord: { alignSelf: 'stretch', fontFamily: fonts.headingBold, fontSize: 14, color: VP.ink, textAlign: 'center' },
  fanEmpty: { width: 104, height: 104 },

  dashMemory: { backgroundColor: neutral.white, borderRadius: 22, padding: 12, gap: 8, borderWidth: 1, borderColor: VP.line },
  dashMemoryTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  dashMemoryTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: VP.ink },
  dashMemoryHint: { fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: VP.mintDeep },
  dashMemoryBar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: '#F1EDE6', gap: 2 },
  dashMemoryLegend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  dashMemoryItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 },
  dashMemoryDot: { width: 9, height: 9, borderRadius: 5 },
  dashMemoryLabel: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.textBody },
  dashMemoryCount: { fontFamily: fonts.headingBold, fontSize: 12.5, color: colors.textHeading },

  dashTools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  progressHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  progressTabs: { flexDirection: 'row', backgroundColor: '#F3EEE6', borderRadius: 999, padding: 3 },
  progressTab: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  progressTabOn: { backgroundColor: neutral.white, shadowColor: VP.ink, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  progressTabText: { fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: VP.inkSoft },
  progressTabTextOn: { color: VP.ink, fontFamily: fonts.headingBold },
  shortcut: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 9,
    borderRadius: 16,
    backgroundColor: neutral.white,
    borderWidth: 1,
    borderColor: VP.line,
    borderBottomWidth: 3,
  },
  shortcutPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
  shortcutArt: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shortcutImage: { width: 30, height: 30 },
  shortcutLabel: { fontFamily: fonts.headingBold, fontSize: 14, color: VP.ink },
  shortcutSub: { fontFamily: fonts.bodyRegular, fontSize: 11, lineHeight: 14, color: VP.inkSoft, marginTop: 1 },

  // Dashboard fits one screen: hero, the chest, two rows of tiles; the tiles share what is left above the tab bar.
  home: { flex: 1, paddingHorizontal: spacing.md, paddingTop: 4, paddingBottom: 116, gap: 12 },
  grid: { flex: 1, gap: 12 },
  formTagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  formTagNewRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  formTagAdd: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  tagFilterPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  tagFilterPillText: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.brand },
  dictTagPill: { backgroundColor: '#F5F3FF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, maxWidth: 110 },
  dictTagPillText: { fontFamily: fonts.headingSemiBold, fontSize: 11, color: '#6D28D9' },
  saveBtnText: { fontFamily: fonts.headingBold, fontSize: 15, color: neutral.white, letterSpacing: 0.3 },
  saveBtnPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.brand, borderRadius: radii.pill, paddingVertical: 15, borderBottomWidth: 4, borderBottomColor: '#3730A3' },
  textInputFocused: { borderColor: colors.brand, backgroundColor: neutral.white },
  previewWordLevelText: { fontFamily: fonts.mono, fontSize: 11, fontWeight: 'bold', color: neutral.white },
  previewWordLevel: { backgroundColor: colors.brand, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9 },
  previewWordTr: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: colors.textMuted, marginTop: 1 },
  previewWordTerm: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.textHeading },
  previewWord: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.backgroundSecondary, borderRadius: 18, borderLeftWidth: 6, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 16, borderWidth: 1, borderColor: '#EEF2FF' },
  modalIcon: { width: 52, height: 52 },
  modalGrab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#E2E8F0', marginBottom: 12 },
  dictStrip: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6 },
  relearnPillText: { fontFamily: fonts.headingBold, fontSize: 11.5, color: '#B45309' },
  relearnPill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FEF3C7', borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 8 },
  practiceCount: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.textMuted, minWidth: 40, textAlign: 'right' },
  tileArt: { position: 'absolute', right: 6, top: 6, width: 62, height: 62 },
  tileWrap: { flex: 1, borderRadius: 22, backgroundColor: neutral.white },
  heroBtnPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  heroChipText: { fontFamily: fonts.headingBold, fontSize: 10.5, letterSpacing: 0.8, color: '#E0E7FF' },
  heroChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 },
  heroText: { paddingRight: 70, gap: 10 },
  heroArt: { position: 'absolute', right: -6, top: 4, width: 104, height: 104 },
  heroBlobB: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.06)', left: -30, bottom: -40 },
  heroBlobA: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.08)', right: -50, top: -60 },
  addPillText: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.brand },
  addPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EEF2FF', borderRadius: radii.pill, paddingLeft: 10, paddingRight: 14, paddingVertical: 8 },
  homeScroll: { paddingHorizontal: spacing.md, paddingTop: 4, paddingBottom: 130, gap: 14 },
  addCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 26, padding: 18, overflow: 'hidden', minHeight: 150, justifyContent: 'center' },
  heroTitle: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 32, color: neutral.white },
  heroSub: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 20, color: '#E0E7FF' },
  heroBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: neutral.white, borderRadius: radii.pill, paddingVertical: 13, paddingHorizontal: 22, borderBottomWidth: 4, borderBottomColor: '#C7D2FE', marginTop: 2 },
  heroBtnText: { fontFamily: fonts.headingBold, fontSize: 14.5, letterSpacing: 0.4, color: colors.brand },
  heroLink: { alignSelf: 'flex-start', paddingVertical: 2 },
  heroLinkText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: '#E0E7FF', textDecorationLine: 'underline' },
  tileRow: { flex: 1, flexDirection: 'row', gap: 12 },
  tile: { flex: 1, minHeight: 92, borderRadius: 22, padding: 14, borderWidth: 1, borderColor: '#EEF2FF', overflow: 'hidden' },
  tileTitle: { fontFamily: fonts.headingBold, fontSize: 16.5, color: colors.textHeading },
  tileSub: { fontFamily: fonts.bodyRegular, fontSize: 12, lineHeight: 17, color: colors.textMuted, marginTop: 2 },
  practiceRoot: { flex: 1, backgroundColor: colors.backgroundSecondary },
  practiceTop: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: 10 },
  practiceClose: { width: 38, height: 38, borderRadius: 19, backgroundColor: neutral.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  practiceDone: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, gap: 10 },
  collectionRoot: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: neutral.white,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 22,
    color: colors.textHeading,
  },
  deckPillLevel: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  deckPillLevelText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    fontWeight: 'bold',
    color: neutral.white,
  },
  cardMenuDotsButton: {
    padding: 4,
  },
  cardArea: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 6, minHeight: 340 },
  gradeContainer: { marginTop: 14 },
  gradeRow: { flexDirection: 'row', gap: 10 },
  gradeButton: { flex: 1, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderBottomWidth: 5, minHeight: 70 },
  gradeButtonHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  gradeButtonLabel: { fontFamily: fonts.headingBold, fontSize: 15 },
  gradeButtonSub: { fontFamily: fonts.bodyMedium, fontSize: 11, marginTop: 3, opacity: 0.9 },
  errorText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11,
    color: colors.error,
    textAlign: 'center',
    marginTop: 4,
  },
  emptyImage: { width: 160, height: 160, marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.headingBold, fontSize: 21, lineHeight: 27, color: colors.textHeading, textAlign: 'center' },
  emptySub: { fontFamily: fonts.bodyRegular, fontSize: 13.5, color: colors.textBody, textAlign: 'center', lineHeight: 20, marginBottom: spacing.md },
  emptyButton: {
    width: '100%',
  },
  dictionaryContainer: { flex: 1, paddingHorizontal: spacing.md },
  searchBarBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: neutral.white, borderRadius: 16, paddingHorizontal: 14, height: 46, borderWidth: 1, borderColor: VP.line, gap: 8 },
  searchBarInput: {
    flex: 1,
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    color: colors.textHeading,
  },
  filterRow: {
    gap: 5,
  },
  levelFilterChip: {
    backgroundColor: neutral.white,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
  },
  levelFilterChipActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  posFilterChip: {
    backgroundColor: neutral.white,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
  },
  filterChipText: {
    fontFamily: fonts.headingBold,
    fontSize: 10,
    color: colors.textMuted,
  },
  filterChipTextActive: {
    color: neutral.white,
  },
  activeFilterSummaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  activeFilterSummaryText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12.5,
    color: VP.inkSoft,
  },
  clearAllFiltersLink: {
    fontFamily: fonts.headingBold,
    fontSize: 12.5,
    color: VP.coralDeep,
  },
  dictionaryList: { gap: 10, paddingBottom: 30, marginTop: 4 },
  dictWordCard: { backgroundColor: neutral.white, borderRadius: 20, paddingVertical: 14, paddingRight: 14, paddingLeft: 20, gap: 8, borderWidth: 1, borderColor: colors.borderLight, overflow: 'hidden' },
  dictBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  dictLevelPill: { backgroundColor: colors.brand, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  dictLevelPillText: {
    fontFamily: fonts.mono,
    fontSize: 9,
    fontWeight: 'bold',
    color: neutral.white,
  },
  dictPosPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  dictPosPillText: {
    fontFamily: fonts.headingBold,
    fontSize: 9,
    textTransform: 'uppercase',
  },
  dictSoundButton: { backgroundColor: '#EEF2FF', width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dictTerm: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.textHeading },
  dictTranslation: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: colors.textBody, marginTop: 1 },
  dictExample: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  dictEmptyBlock: {
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dictEmptyText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: { backgroundColor: neutral.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: spacing.lg, paddingTop: 10, maxHeight: '92%' },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  modalTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.textHeading },
  modalSub: { fontFamily: fonts.bodyRegular, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  closeModalButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.borderLight, alignItems: 'center', justifyContent: 'center' },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: { fontFamily: fonts.headingBold, fontSize: 11, color: colors.textBody, marginBottom: 7, letterSpacing: 0.6 },
  levelSelectorRow: {
    flexDirection: 'row',
    gap: 6,
  },
  levelSelectPill: { flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.backgroundSecondary, borderRadius: 14, borderWidth: 2, borderColor: '#E2E8F0' },
  levelSelectPillActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  levelSelectText: { fontFamily: fonts.headingBold, fontSize: 12.5, color: colors.textHeading },
  levelSelectTextActive: {
    color: neutral.white,
  },
  posSelectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  posSelectPill: { paddingHorizontal: 14, paddingVertical: 9, backgroundColor: colors.backgroundSecondary, borderRadius: radii.pill, borderWidth: 2, borderColor: '#E2E8F0' },
  posSelectText: { fontFamily: fonts.headingBold, fontSize: 12, color: colors.textHeading },
  posSelectTextActive: {
    color: neutral.white,
  },
  textInput: { backgroundColor: colors.backgroundSecondary, borderWidth: 2, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.bodyRegular, fontSize: 14.5, color: colors.textHeading },
  textArea: { height: 78, textAlignVertical: 'top' },
  modalActionsRow: { marginTop: spacing.xs, marginBottom: spacing.lg },
  actionSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  actionSheetCard: {
    backgroundColor: neutral.white,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  actionSheetHeader: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
  },
  actionSheetWordTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 20,
    color: colors.textHeading,
  },
  actionSheetWordSub: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  actionSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionTextCol: {
    flex: 1,
  },
  actionRowTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: colors.textHeading,
  },
  actionRowSub: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  actionDivider: {
    height: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  actionCancelButton: {
    backgroundColor: colors.borderLight,
    borderRadius: radii.pill,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  actionCancelButtonText: {
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: colors.textHeading,
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  confirmCard: {
    backgroundColor: neutral.white,
    borderRadius: radii.lg,
    padding: spacing.lg,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
  },
  confirmTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 18,
    color: colors.textHeading,
    marginBottom: 6,
  },
  confirmDesc: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    color: colors.textBody,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: spacing.lg,
  },
  confirmActionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  actionIconBox3D: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
  },
  actionIconImage3D: {
    width: 32,
    height: 32,
  },
  confirmIconWrap3D: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  confirmImage3D: {
    width: 58,
    height: 58,
  },
  confirmCancelBtn: {
    flex: 1,
    backgroundColor: colors.borderLight,
    borderRadius: radii.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmCancelText: {
    fontFamily: fonts.headingBold,
    fontSize: 13,
    color: colors.textHeading,
  },
  confirmDeleteBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: radii.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmDeleteText: {
    fontFamily: fonts.headingBold,
    fontSize: 13,
    color: neutral.white,
  },
  deckSelectScroll: {
    paddingVertical: 4,
    gap: 8,
  },
  deckSelectChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radii.pill, backgroundColor: colors.backgroundSecondary, borderWidth: 2, borderColor: '#E2E8F0' },
  deckSelectChipActive: {
    backgroundColor: '#EEF2FF',
    borderColor: colors.brand,
  },
  deckSelectChipText: {
    fontFamily: fonts.headingSemiBold,
    fontSize: 11.5,
    color: colors.textBody,
  },
  deckSelectChipTextActive: {
    color: colors.brand,
    fontWeight: 'bold',
  },
  assignModalContainer: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
  },
  assignModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  assignModalTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 16,
    color: colors.textHeading,
  },
  assignModalSub: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  assignDeckItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: neutral.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.2,
  },
  assignDeckEmojiBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignDeckEmoji: {
    fontSize: 22,
  },
  assignDeckTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: colors.textHeading,
  },
  assignDeckSub: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  practiceScrollContent: { flexGrow: 1, paddingHorizontal: spacing.md, paddingBottom: 16 },
  sessionTrack: { height: 14, borderRadius: 7, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  sessionFill: { height: '100%', borderRadius: 7, backgroundColor: colors.success },
  gradeButtonPressed: {
    transform: [{ translateY: 2 }],
    borderBottomWidth: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: neutral.white,
    borderWidth: 1,
    borderColor: VP.line,
  },
  filterToggleBtnActive: {
    backgroundColor: VP.ink,
    borderColor: VP.ink,
  },
  filterToggleDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error,
    borderWidth: 1.5,
    borderColor: neutral.white,
  },
  filterPanel: {
    gap: 6,
  },
  dictTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dictDueText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 10,
    color: colors.textMuted,
  },
});
