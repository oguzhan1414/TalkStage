import { voiceRoomStyles, type DisplayBubble } from '../components/VoiceRoomUI';
import { VoiceStage } from '../components/VoiceStage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { mivoHomeImages, mivoVoiceImages } from '../assets/images';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AiOrb } from '../components/AiOrb';
import { MivoAvatar } from '../components/MivoAvatar';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { MicPermissionPrompt } from '../components/MicPermissionPrompt';
import { VoicePrivacyPrompt } from '../components/VoicePrivacyPrompt';
import { TappableWords } from '../components/TappableWords';
import { VoiceSessionSummary, type SessionEndReason, type SessionNote } from '../components/VoiceSessionSummary';
import { Toast } from '../components/Toast';
import { Waveform } from '../components/Waveform';
import { useFreeChatSocket, type TurnPhase } from '../hooks/useFreeChatSocket';
import { confirmLeave, useConfirmBack } from '../hooks/useConfirmLeave';
import { api, apiErrorMessage } from '../lib/api';
import { postQueued } from '../lib/outbox';
import { haptics } from '../lib/haptics';
import { setLearningFlag } from '../lib/learningFlags';
import { recordStep } from '../lib/pathProgress';
import { trackEvent } from '../lib/analytics';
import { SCENE_STAR2_PREFIX, SCENE_STAR3_PREFIX } from '../lib/sceneProgress';
import { colors, fonts, radii, spacing } from '../theme/tokens';
import type { VocabCardCreate } from '../types/api';
import type { WsCorrectionData, WsWordMetric } from '../types/ws';
import type { FreeChatRoomScreenProps } from '../navigation/types';
import { useTrackScreenView } from '../lib/analytics';
import { usePronunciation } from '../hooks/usePronunciation';
import { MivoLoader } from '../components/MivoLoader';
import { Button } from '../components/Button';
import { isProUser } from '../lib/revenuecat';
import { getLocale, t } from '../i18n';
import { KeyboardSafe } from '../components/KeyboardSafe';
import { WordSheet } from '../components/WordSheet';
import { FREE_CHAT_SCENARIOS } from '../data/freeChatScenarios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { unitSceneFor, type UnitScene } from '../data/path/unitScenes';
import { loc } from '../data/path/types';
import { UnitSceneResult, type UnitSceneNote, type UnitSceneOutcome } from '../components/UnitSceneResult';

/** Failed tries of a unit-end scene, per path step (after a few, "Yine de geç" appears). */
const UNIT_ATTEMPTS_PREFIX = 'unit_scene_attempts_';

const AI_NAME = 'Mivo';
const AI_ROLE = t("Serbest Sohbet Koçun");

// Below this, Deepgram likely misheard rather than just transcribed
// imperfectly — mirrors LiveConversationRoomScreen's identical threshold.
const LOW_CONFIDENCE_THRESHOLD = 0.55;

const CLOSE_REASON_MESSAGES: Record<string, string> = {
  daily_voice_limit: t("Bugünkü sesli pratik süren doldu. Yarın tekrar devam edebilirsin."),
  service_busy: t("Sesli odalar şu an çok yoğun. Lütfen biraz sonra tekrar dene."),
  missing_api_base_url: t("Backend adresi yapılandırılmamış (EXPO_PUBLIC_API_BASE_URL)."),
  connection_error: t("Sesli odaya bağlanılamadı. İnternet bağlantını kontrol et."),
  auth_required: t("Oturum doğrulanamadı. Lütfen yeniden giriş yap."),
  auth_invalid: t("Oturumunun süresi dolmuş. Lütfen yeniden giriş yap."),
  account_deleted: t("Bu hesap silinmiş. Lütfen çıkış yapıp yeni bir hesapla giriş yap."),
  voice_reply_failed: t("AI yanıtı oluşturulamadı. Birkaç saniye sonra tekrar konuşabilirsin."),
  session_error: t("Canlı konuşma bağlantısında beklenmeyen bir hata oluştu."),
  microphone_start_failed: t("Mikrofon başlatılamadı. Uygulama izinlerini kontrol et."),
  app_backgrounded: t("Uygulamadan ayrıldığın için konuşma duraklatıldı. Tekrar bağlanarak yeni bir konuşma başlatabilirsin."),
  time_limit_reached: t("Bu sohbetin süresi doldu."),
  free_chat_trial_used: t("Mivo ile ücretsiz deneme sohbetini kullandın. Pro ile istediğin kadar sohbet edebilirsin."),
  daily_scene_used: t("Bugünkü ücretsiz sahne hakkın doldu. Yarın yeni bir sahne seni bekliyor, Pro ile hemen devam edebilirsin."),
  daily_path_scene_used: t("Bugünkü ücretsiz yol sahnen doldu. Okumaya devam edebilir, bu sahneyi yarın oynayabilirsin. Pro ile hemen oynayabilirsin."),
  path_scene_pro: t("Mivo ile ünite provası her seviyenin ilk ünitesinde ücretsiz. Sonraki ünitelerde Pro ile prova edebilirsin; hikâye yolu ücretsiz devam ediyor."),
  idle_timeout: t("Uzun süre sessiz kaldığın için oda kapandı."),
};

/** Free plan limits (backend app/services/voice_access.py): the closed room offers Pro instead of "Tekrar Bağlan". */
const OFFER_REASONS = new Set(['free_chat_trial_used', 'daily_scene_used', 'daily_path_scene_used', 'path_scene_pro', 'quota_exceeded', 'pro_only']);

/** Closes the user did not ask for: offer "Tekrar Bağlan" even after turns were spoken. */
const DROP_REASONS = new Set(['app_backgrounded', 'connection_error', 'session_error', 'reply_timeout', 'slow_connection', 'connection_timeout']);

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

/**
 * Topic-less free-chat voice room — same core turn-loop UI as
 * `LiveConversationRoomScreen`, minus everything tied to a `scenarios` row
 * (ai_name/ai_role badges, the objectives "İpuçları" card, `scene.complete`
 * banner, Scorecard/`POST /sessions/end`). There's no scenario to attribute
 * a session to, so exiting just ends the socket and goes back — grammar
 * mistakes are still logged server-side (`source: "voice_free_chat"`), the
 * "systematic tracking" half of this feature doesn't depend on a scorecard.
 */
export function FreeChatRoomScreen({ navigation, route }: FreeChatRoomScreenProps) {
  const scene = route.params?.scene;
  const twistTitle = route.params?.twistTitle;
  const twistEmoji = route.params?.twistEmoji;
  const twistHint = route.params?.twistHint;
  const sceneHints = route.params?.sceneHints;
  const focusTopic = route.params?.focusTopic;
  const reviewTopics = route.params?.reviewTopics;
  const reviewId = route.params?.reviewId;
  const storyFocus = route.params?.storyFocus;
  const unitFocus = route.params?.unitFocus;
  // A written unit-end scene (data/path/unitScenes.ts): no lesson recap, goals tracked by the server.
  const unitScene = unitSceneFor(unitFocus?.sceneId);
  const isReview = Boolean(reviewTopics?.length);
  useTrackScreenView(
    scene ? 'scene_play_started' : isReview ? 'review_started' : focusTopic ? 'topic_practice_started' : 'free_chat_started',
    scene ? { scene_id: scene.id } : focusTopic?.topicCode ? { topic: focusTopic.topicCode } : {}
  );
  const aiName = scene?.ai_name || AI_NAME;
  // One topic = the per-topic "Konu Tekrarı" (teach-then-practice); several = a mixed recall chat.
  const singleReview = reviewTopics?.length === 1 ? reviewTopics[0] : undefined;
  const chatChoice = route.params?.chat;
  const chatRole = chatChoice
    ? chatChoice.mode === 'daily'
      ? t("Günün nasıldı?")
      : chatChoice.mode === 'custom'
        ? chatChoice.custom
        : FREE_CHAT_SCENARIOS.find((sc) => sc.id === chatChoice.topic)?.title()
    : undefined;
  const aiRole = scene?.ai_role || chatRole || (unitScene ? loc(unitScene.partnerRole) : unitFocus ? t("Gerçek hayata hazırlık") : singleReview ? singleReview.title : isReview ? t("Mivo ile Tekrar") : focusTopic?.title) || AI_ROLE;
  const { finishTransition } = useMivoTransition();

  const voice = useFreeChatSocket(
    scene,
    isReview
      ? {
          title: singleReview ? singleReview.title : t("Mivo ile Tekrar"),
          kind: 'review',
          code: singleReview?.code,
          topics: (reviewTopics ?? []).map((tp) => ({ title: tp.title, formula: tp.formula, words: tp.targetWords })),
        }
      : focusTopic
        ? { title: focusTopic.title, formula: focusTopic.formula, words: focusTopic.targetWords, code: focusTopic.topicCode }
        : unitFocus
          ? {
              kind: 'unit',
              title: unitFocus.title,
              situation: unitFocus.situation,
              points: unitFocus.points,
              words: unitFocus.words,
              step: unitFocus.stepId,
              ...(unitScene
                ? {
                    scene: {
                      partner: unitScene.partner,
                      role: loc(unitScene.partnerRole),
                      first_line: unitScene.firstLine,
                      situation: loc(unitScene.situation),
                      facts: unitScene.facts,
                      ending: unitScene.ending,
                      goals: unitScene.goals.map((goal) => ({ id: goal.id, check: goal.check, nudge: goal.nudge })),
                    },
                  }
                : {}),
            }
          : storyFocus
          ? { kind: 'story', title: storyFocus.title, grammar: storyFocus.grammar, story: storyFocus.story, summary: storyFocus.summary, words: storyFocus.words }
          : undefined,
    route.params?.origin,
    route.params?.chat
  );
  const { data: isPro } = useQuery({ queryKey: ['isProUser'], queryFn: isProUser, staleTime: 60_000 });
  const {
    status,
    closeInfo,
    permissionDenied,
    voicePrivacyLoading,
    needsVoicePrivacyAcknowledgement,
    acknowledgeVoicePrivacy,
    interimText,
    interimWords,
    liveError,
    aiReplyText,
    correction,
    turns,
    turnPhase,
    startTurn,
    stopTurn,
    redoTurn,
    confirmTranscript,
    retryLastTurn,
    pendingTranscript,
    pendingWords,
    pendingConfidence,
    suggestedReplies,
    coachTipTr,
    stopAiAudio,
    replayAiAudio,
    hasReplayableAudio,
    micLevelDb,
    orbState,
    endSession,
    reconnect,
    sceneCompleteSummary,
    unitProgress,
    conversationEnded,
    timeWarning,
    correctionsCount,
  } = voice;
  // Read when the room closes (the close can run from an effect scheduled a render earlier).
  const unitProgressRef = useRef(unitProgress);
  unitProgressRef.current = unitProgress;
  const [unitOutcome, setUnitOutcome] = useState<UnitSceneOutcome | null>(null);
  const unitAttemptsRef = useRef(0);
  useEffect(() => {
    if (!unitScene || !unitFocus) return;
    AsyncStorage.getItem(UNIT_ATTEMPTS_PREFIX + unitFocus.stepId)
      .then((v) => {
        unitAttemptsRef.current = Number(v) || 0;
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const queryClient = useQueryClient();
  const { pronounce } = usePronunciation();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const chatScrollRef = useRef<ScrollView>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitingRef = useRef(false);
  const hintUsedRef = useRef(false);

  useEffect(() => {
    // The room shows its own moving Mivo while it connects: release the full-screen transition right away.
    finishTransition();
  }, [finishTransition]);

  useEffect(() => {
    if (status !== 'open') return;
    const interval = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
  }, []);

  useEffect(() => {
    if (pendingTranscript != null) {
      setEditedTranscript(pendingTranscript);
      setIsEditingTranscript(false);
    }
  }, [pendingTranscript]);

  const openHints = () => {
    haptics.selection();
    if (sceneHints?.costsStar && !hintUsedRef.current) {
      Alert.alert(t("İpucu kullanılsın mı?"), t("İpucu kullanırsan bu sahneden en fazla 2 yıldız kazanırsın."), [
        { text: t("Vazgeç"), style: 'cancel' },
        {
          text: t("İpucunu göster"),
          onPress: () => {
            hintUsedRef.current = true;
            setHintsOpen(true);
          },
        },
      ]);
      return;
    }
    setHintsOpen(true);
  };

  const showToast = (message: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast(message);
    toastTimeoutRef.current = setTimeout(() => setToast(null), 1600);
  };

  const [wordSheet, setWordSheet] = useState<{ word: string; sentence: string } | null>(null);
  const [savedWords, setSavedWords] = useState<string[]>([]);
  const handleSaveWord = async (word: string, sentence: string, meaning?: string | null) => {
    try {
      const payload: VocabCardCreate = {
        term: word,
        ...(meaning ? { translation: meaning } : {}),
        example_sentence: sentence,
        source_label: t("Serbest Sohbet (Sesli)"),
      };
      await api.post('/vocab-cards', payload);
      queryClient.invalidateQueries({ queryKey: ['vocab-cards'] });
      setSavedWords((list) => (list.includes(word) ? list : [...list, word]));
      showToast(t("\"{{word}}\" kelime defterine eklendi", { word }));
    } catch (err) {
      showToast(apiErrorMessage(err, t("Kelime kaydedilemedi")));
    }
  };

  // Konu pratiği: 3 konuşma turundan sonra tamamlanır — XP/seri kaydı + "pratik yapıldı" bayrağı
  // (Bugün yolundaki Mivo pratiği düğümü ve Hata Defterim bu bayrağı/konu kodunu kullanır).
  const focusUserTurns = turns.filter((turn) => turn.role === 'user').length;
  const focusDoneRef = useRef(false);
  useEffect(() => {
    if ((!focusTopic && !isReview) || focusDoneRef.current || focusUserTurns < 3) return;
    focusDoneRef.current = true;
    if (isReview || focusTopic?.formula) {
      postQueued('/progress/log-practice')
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['me'] });
          queryClient.invalidateQueries({ queryKey: ['progress'] });
        })
        .catch(() => {});
      const flagId = isReview ? reviewId : focusTopic?.topicCode;
      if (flagId) setLearningFlag(`topic_chat_completed_${flagId}`);
    }
    haptics.success();
    showToast(isReview ? t("Tekrarı tamamladın! 🎉") : t("Konu pratiğini tamamladın! 🎉"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTopic, isReview, focusUserTurns]);

  // Sahne modu: oturum bitince yıldız hesapla (2★ = en az 4 cümle söyledi ya da hedefler tamamlandı,
  // 3★ = hedefler tamamlandı ve en fazla 2 düzeltme aldı). Yıldız bayrakları `/learning-flags` ile senkron.
  const [resultStars, setResultStars] = useState<0 | 2 | 3 | null>(null);
  const limitReason = status === 'closed' && closeInfo && OFFER_REASONS.has(closeInfo.reason) ? closeInfo.reason : null;
  useEffect(() => {
    if (limitReason) trackEvent('free_limit_hit', { reason: limitReason });
  }, [limitReason]);

  // How the room ended (null while it runs): drives the summary card.
  const [endReason, setEndReason] = useState<SessionEndReason | null>(null);
  const notes: SessionNote[] = turns.flatMap((turn) =>
    turn.role === 'user' && turn.correction?.has_error && turn.correction.corrected
      ? [{ wrong: turn.text, corrected: turn.correction.corrected, explanation: turn.correction.explanation_tr }]
      : []
  );

  /** The unit-end scene's result: stars from the goals met (kept by the server), notes from the turns' corrections. */
  const finishUnitScene = () => {
    if (!unitScene || !unitFocus) return;
    const goalsMet = unitProgressRef.current.goalsMet.filter((id) => unitScene.goals.some((goal) => goal.id === id));
    const total = unitScene.goals.length;
    const userTurns = turns.filter((turn) => turn.role === 'user');
    const { notes, unresolved } = unitSceneNotes(turns);
    const stars: 0 | 2 | 3 =
      goalsMet.length === total && unresolved === 0 ? 3 : goalsMet.length >= Math.max(1, total - 1) ? 2 : 0;
    let attempts = 0;
    if (stars >= 2) {
      void recordStep(unitFocus.stepId, stars);
      postQueued('/progress/log-practice').catch(() => {});
      AsyncStorage.removeItem(UNIT_ATTEMPTS_PREFIX + unitFocus.stepId).catch(() => {});
      haptics.success();
    } else {
      attempts = unitAttemptsRef.current + 1;
      AsyncStorage.setItem(UNIT_ATTEMPTS_PREFIX + unitFocus.stepId, String(attempts)).catch(() => {});
    }
    trackEvent('unit_scene_finished', { step_id: unitFocus.stepId, stars, goals: goalsMet.length, turns: userTurns.length });
    setUnitOutcome({
      stars,
      goalsMet,
      seconds: elapsedSeconds,
      sentences: userTurns.length,
      wordsUsed: unitProgressRef.current.wordsUsed.length,
      wordsTotal: unitFocus.words.length,
      notes,
      attempts,
    });
  };

  /** The one way out of the room: stops the session, then shows the stars (scene) or the summary card. */
  const finish = (reason: SessionEndReason) => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    endSession();
    if (unitScene) {
      if (turns.some((turn) => turn.role === 'user')) finishUnitScene();
      else navigation.goBack();
      return;
    }
    if (scene || unitFocus) {
      const userTurns = turns.filter((turn) => turn.role === 'user').length;
      const completed = sceneCompleteSummary != null;
      let earned: 0 | 2 | 3 = completed && correctionsCount <= 2 ? 3 : completed || userTurns >= 4 ? 2 : 0;
      // Orta aşamada ipucu kullanıldıysa en fazla 2 yıldız.
      if (hintUsedRef.current && sceneHints?.costsStar && earned === 3) earned = 2;
      if (earned >= 2) {
        if (scene) {
          setLearningFlag(`${SCENE_STAR2_PREFIX}${scene.id}`);
          if (earned === 3) setLearningFlag(`${SCENE_STAR3_PREFIX}${scene.id}`);
        }
        // The path's unit rehearsal: the earned stars complete the step on the path.
        if (unitFocus) void recordStep(unitFocus.stepId, earned);
        postQueued('/progress/log-practice').catch(() => {});
        haptics.success();
        setResultStars(earned);
        return;
      }
    }
    if (turns.some((turn) => turn.role === 'user')) {
      setEndReason(reason);
      return;
    }
    navigation.goBack();
  };
  const handleExit = () => finish('user');

  // Mivo said goodbye: close the room once that reply has been heard (the phase returns to the learner).
  useEffect(() => {
    if (!conversationEnded || turnPhase !== 'thinking_time' || exitingRef.current) return;
    const timer = setTimeout(() => finish('goodbye'), 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationEnded, turnPhase]);

  // The server closed the room (session limit or long silence) after a real conversation: show the summary.
  useEffect(() => {
    if (status !== 'closed' || exitingRef.current) return;
    const reason = closeInfo?.reason === 'time_limit_reached' ? 'time' : closeInfo?.reason === 'idle_timeout' ? 'idle' : null;
    if (reason && turns.some((turn) => turn.role === 'user')) finish(reason);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, closeInfo]);

  // Leaving mid-conversation asks first (X button, Android back, iOS swipe-back).
  const hasConversation = turns.some((turn) => turn.role === 'user');
  const sceneUserTurns = turns.filter((turn) => turn.role === 'user').length;
  const leaveCopy = {
    title: t("Sohbetten çıkmak istiyor musun?"),
    message:
      unitScene && unitProgress.goalsMet.length < unitScene.goals.length
        ? t("Hedefler bitmeden çıkarsan sahne sonucu bu haliyle hesaplanır.")
        : scene && sceneUserTurns < 4
        ? t("Yıldız için en az 4 cümle konuşmalısın. Şimdi çıkarsan bu oynayış sayılmaz.")
        : t("Konuşma burada sona erecek."),
    confirmLabel: t("Çık"),
  };
  const requestExit = () => {
    if (exitingRef.current) return;
    if (!hasConversation || status === 'closed') {
      handleExit();
      return;
    }
    confirmLeave(leaveCopy, handleExit);
  };
  useConfirmBack(() => !exitingRef.current && hasConversation && status !== 'closed', handleExit, leaveCopy);

  // Turn banner — identical phase breakdown to LiveConversationRoomScreen,
  // just with a fixed "Mivo" persona instead of a per-scenario ai_name/ai_role.
  const TURN_PHASE_BANNER: Record<TurnPhase, { label: string; sub: string; color: string }> = {
    ai_speaking: { label: t("{{AI_NAME}} Konuşuyor… Mikrofon Kapalı", { AI_NAME: aiName }), sub: `${aiName} • ${aiRole}`, color: '#6366F1' },
    ai_thinking: { label: t("{{AI_NAME}} Düşünüyor… Mikrofon Kapalı", { AI_NAME: aiName }), sub: `${aiName} • ${aiRole}`, color: '#F59E0B' },
    thinking_time: { label: t("SIRA SENDE"), sub: t("Düşünmek için acele etme 🙂"), color: '#10B981' },
    recording: { label: t("Konuşuyorsun…"), sub: t("Bitirince \"Konuşmayı Bitir\"e dokun"), color: '#10B981' },
    reviewing: { label: t("Transkripti Kontrol Et"), sub: t("Göndermeden önce gözden geçir"), color: '#6366F1' },
    error: { label: t("Bir Sorun Oluştu"), sub: t("Tekrar dene ya da çıkıp tekrar gir"), color: colors.error },
  };
  const turnBannerConfig = TURN_PHASE_BANNER[turnPhase];

  const displayBubbles: DisplayBubble[] = [
    ...turns.map((t, i) =>
      t.role === 'user'
        ? { key: `t-${i}`, kind: 'user' as const, text: t.text, correction: t.correction }
        : { key: `t-${i}`, kind: 'assistant' as const, text: t.text }
    ),
    ...(interimText
      ? [{ key: 'live-user', kind: 'user' as const, text: interimText, words: interimWords, correction }]
      : []),
    ...(aiReplyText ? [{ key: 'live-assistant', kind: 'assistant' as const, text: aiReplyText }] : []),
  ];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardSafe style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable
          onPress={requestExit}
          hitSlop={12}
          style={styles.headerIconButton}
          accessibilityRole="button"
          accessibilityLabel={t("Sohbetten çık")}
        >
          <Ionicons name="close" size={22} color={colors.textHeading} />
        </Pressable>

        <View style={styles.headerTitleCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {scene
              ? scene.title
              : unitScene && unitFocus
                ? unitFocus.situation || unitFocus.title
                : unitFocus
                  ? t("Prova: {{unit}}", { unit: unitFocus.title })
                  : t("{{AI_NAME}} ile Serbest Sohbet", { AI_NAME: aiName })}
          </Text>
          <View style={styles.headerSubRow}>
            <View style={styles.liveIndicatorDot} />
            <Text style={styles.headerTimer}>⏱️ {formatTimer(elapsedSeconds)}</Text>
          </View>
        </View>

        {turns.length > 0 ? (
          <Pressable onPress={handleExit} style={styles.finishHeaderBtn} hitSlop={8}>
            <Text style={styles.finishHeaderBtnText}>{t("Bitir ➔")}</Text>
          </Pressable>
        ) : (
          <View style={styles.headerRightSpacer} />
        )}
      </View>

      {voicePrivacyLoading ? (
        <View style={styles.centerBlock}>
          <MivoLoader size={130} />
          <Text style={[styles.statusText, { marginTop: 14 }]}>{t("Gizlilik tercihleri yükleniyor…")}</Text>
        </View>
      ) : needsVoicePrivacyAcknowledgement ? (
        <View style={styles.centerBlock}>
          <VoicePrivacyPrompt onContinue={acknowledgeVoicePrivacy} />
        </View>
      ) : permissionDenied ? (
        <View style={styles.centerBlock}>
          <MicPermissionPrompt />
        </View>
      ) : status === 'connecting' ? (
        <View style={styles.centerBlock}>
          <MivoLoader size={150} />
          <Text style={[styles.statusText, { marginTop: 16, fontFamily: fonts.headingBold, color: colors.textHeading, fontSize: 16 }]}>{t("Sesli odaya bağlanılıyor…")}</Text>
          <Text style={{ fontFamily: fonts.bodyRegular, fontSize: 12, color: colors.textMuted, marginTop: 4, textAlign: 'center' }}>{t("{{AI_NAME}} seninle konuşmaya hazırlanıyor 🎙️", { AI_NAME: aiName })}</Text>
        </View>
      ) : status === 'closed' ? (
        <View style={styles.centerBlock}>
          <View style={styles.closedCard}>
            <Image source={closeInfo && (OFFER_REASONS.has(closeInfo.reason) || (closeInfo.reason === 'time_limit_reached' && isPro === false)) ? mivoHomeImages.pro : mivoVoiceImages.think} style={styles.closedMivo} resizeMode="contain" />
            <Text style={styles.closedTitle}>
              {closeInfo && (OFFER_REASONS.has(closeInfo.reason) || (closeInfo.reason === 'time_limit_reached' && isPro === false)) ? t("Bir sohbet daha?") : closeInfo?.reason === 'idle_timeout' ? t("Mivo seni bekledi") : t("Sohbet kapandı")}
            </Text>
            <Text style={styles.closedText}>{(closeInfo && CLOSE_REASON_MESSAGES[closeInfo.reason]) ?? t("Bağlantı tamamlandı.")}</Text>
            {closeInfo && (OFFER_REASONS.has(closeInfo.reason) || (closeInfo.reason === 'time_limit_reached' && isPro === false)) ? (
              <Pressable onPress={() => navigation.navigate('Paywall')} style={({ pressed }) => [styles.closedPro, pressed && { opacity: 0.9 }]} accessibilityRole="button">
                <Text style={styles.closedProText}>{t("👑 Pro ile sınırsız konuş")}</Text>
              </Pressable>
            ) : null}
            {closeInfo?.reason !== 'daily_voice_limit' && !(closeInfo && OFFER_REASONS.has(closeInfo.reason)) && (turns.length === 0 || (closeInfo && DROP_REASONS.has(closeInfo.reason))) ? (
              <Pressable onPress={reconnect} style={({ pressed }) => [styles.closedPrimary, pressed && { opacity: 0.9 }]} accessibilityRole="button">
                <Ionicons name="refresh" size={18} color="#FFFFFF" />
                <Text style={styles.closedPrimaryText}>{t("Yeniden bağlan")}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={styles.closedBack} accessibilityRole="button">
              <Text style={styles.backLink}>{t("Geri Dön")}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.mainLayout}>
          {/* The room's language deal, until the first answer: Mivo explains in your language, you answer in English. */}
          {getLocale() !== 'en' && !unitScene && !turns.some((turn) => turn.role === 'user') ? (
            <View style={styles.langNote}>
              <Ionicons name="information-circle" size={16} color={colors.brand} />
              <Text style={styles.langNoteText}>{t("Mivo seninle kendi dilinde konuşur; sen cevaplarını İngilizce söyle.")}</Text>
            </View>
          ) : null}

          {unitScene ? <UnitGoalBar scene={unitScene} goalsMet={unitProgress.goalsMet} /> : null}

          {scene && twistTitle ? (
            <View style={styles.twistStrip}>
              <Text style={styles.twistEmoji}>{twistEmoji ?? '🎬'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.twistTitle}>{t("Bu sefer: {{twist}}", { twist: twistTitle })}</Text>
                {twistHint ? <Text style={styles.twistHint}>{twistHint}</Text> : null}
              </View>
            </View>
          ) : null}

          {scene && sceneHints ? (
            <Pressable
              onPress={openHints}
              accessibilityRole="button"
              accessibilityLabel={t("İpucu")}
              style={styles.hintBtn}
            >
              <Ionicons name="bulb-outline" size={16} color="#B45309" />
              <Text style={styles.hintBtnText}>{t("İpucu")}</Text>
            </Pressable>
          ) : null}

          {(scene || unitFocus) && sceneCompleteSummary ? (
            <Pressable onPress={handleExit} style={styles.sceneDoneStrip}>
              <Ionicons name="checkmark-circle" size={18} color="#059669" />
              <Text style={styles.sceneDoneText} numberOfLines={2}>
                {t("Hedefleri tamamladın! Bitirmek için dokun ➔")}
              </Text>
            </Pressable>
          ) : null}

          {liveError ? (
            <View style={styles.liveErrorBanner}>
              <Ionicons name="alert-circle-outline" size={17} color={colors.error} />
              <Text style={styles.liveErrorBannerText}>{liveError}</Text>
            </View>
          ) : null}

          <VoiceStage
            voice={voice}
            aiName={aiName}
            bubbles={displayBubbles}
            pronounce={pronounce}
            onWordPress={(word, sentence) => setWordSheet({ word, sentence })}
            celebrate={sceneCompleteSummary != null}
            timeWarning={timeWarning}
          />
        </View>
      )}

      {sceneHints ? (
        <Modal visible={hintsOpen} transparent animationType="slide" onRequestClose={() => setHintsOpen(false)}>
          <Pressable style={styles.hintBackdrop} onPress={() => setHintsOpen(false)}>
            <Pressable style={styles.hintSheet} onPress={() => {}}>
              <View style={styles.hintGrab} />
              <Text style={styles.hintTitle}>{t("Bu sahnede yapacakların")}</Text>
              {sceneHints.goals.map((goal, i) => (
                <View key={i} style={styles.hintGoalRow}>
                  <Text style={styles.hintGoalNo}>{i + 1}</Text>
                  <Text style={styles.hintGoalText}>{goal}</Text>
                </View>
              ))}
              <Text style={styles.hintSubTitle}>{t("İşine yarayacak cümleler")}</Text>
              {sceneHints.phrases.map((ph) => (
                <Pressable key={ph.en} onPress={() => pronounce(ph.en)} style={styles.hintPhrase} accessibilityRole="button">
                  <Ionicons name="volume-medium-outline" size={18} color={colors.brand} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hintPhraseEn}>{ph.en}</Text>
                    <Text style={styles.hintPhraseTr}>{ph.tr}</Text>
                  </View>
                </Pressable>
              ))}
              <Pressable onPress={() => setHintsOpen(false)} style={styles.hintClose}>
                <Text style={styles.hintCloseText}>{t("Tamam")}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}

      {toast ? <Toast message={toast} /> : null}

      <VoiceSessionSummary
        visible={endReason !== null}
        reason={endReason ?? 'user'}
        seconds={elapsedSeconds}
        sentences={turns.filter((turn) => turn.role === 'user').length}
        notes={notes}
        savedWords={savedWords}
        onClose={() => navigation.goBack()}
        onOpenMistakes={() => {
          setEndReason(null);
          navigation.replace('MistakesNotebook');
        }}
        onReconnect={
          endReason === 'idle'
            ? () => {
                setEndReason(null);
                exitingRef.current = false;
                setElapsedSeconds(0);
                reconnect();
              }
            : undefined
        }
      />

      {unitScene && unitOutcome ? (
        <UnitSceneResult
          scene={unitScene}
          outcome={unitOutcome}
          summary={sceneCompleteSummary}
          onContinue={() => navigation.goBack()}
          onRetry={() => navigation.replace('FreeChatRoom', { unitFocus, origin: 'path' })}
          onSkip={() => {
            if (unitFocus) {
              void recordStep(unitFocus.stepId, 1);
              AsyncStorage.removeItem(UNIT_ATTEMPTS_PREFIX + unitFocus.stepId).catch(() => {});
            }
            navigation.goBack();
          }}
          onExit={() => navigation.goBack()}
        />
      ) : null}

      {resultStars ? (
        <View style={styles.resultOverlay}>
          <View style={styles.resultCard}>
            <MivoAvatar state="success" size={96} showGlow={false} />
            <Text style={styles.resultStarsRow}>{'⭐'.repeat(resultStars)}{'☆'.repeat(3 - resultStars)}</Text>
            <Text style={styles.resultTitle}>
              {resultStars === 3 ? t("Mükemmel sahne!") : t("Sahneyi canlı oynadın!")}
            </Text>
            <Text style={styles.resultSub}>
              {resultStars === 3
                ? t("Hedeflerin hepsini az hatayla tamamladın. Bir dahaki sefere farklı bir komplikasyon seni bekliyor.")
                : t("3. yıldız için hedefleri tamamla ve en fazla 2 düzeltme al. Yeniden oynarsan farklı bir komplikasyon çıkar.")}
            </Text>
            <Pressable onPress={() => navigation.goBack()} style={styles.resultBtn}>
              <Text style={styles.resultBtnText}>{t("Tamam")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      <WordSheet
        target={wordSheet}
        onClose={() => setWordSheet(null)}
        onListen={(w) => void pronounce(w)}
        onSave={(w, sentence, meaning) => void handleSaveWord(w, sentence, meaning)}
      />
      </KeyboardSafe>
    </SafeAreaView>
  );
}

type RoomTurn = { role: string; text: string; correction?: WsCorrectionData | null };

/**
 * The unit-end scene's notes from the learner's turns: 'natural' (correct, a more natural phrasing exists) and
 * mistakes ('stop' = Mivo asked for a retry, 'minor' = small slip). A stop counts as fixed when the next sentence
 * was not stopped again; `unresolved` = stops that were never fixed.
 */
function unitSceneNotes(turns: RoomTurn[]): { notes: UnitSceneNote[]; unresolved: number } {
  const users = turns.filter((turn) => turn.role === 'user');
  const notes: UnitSceneNote[] = [];
  let unresolved = 0;
  users.forEach((turn, i) => {
    const c = turn.correction;
    if (!c?.has_error || !c.corrected) return;
    if (c.severity === 'natural') {
      notes.push({ said: turn.text, better: c.corrected, kind: 'natural' });
      return;
    }
    const fixed = c.severity === 'stop' ? Boolean(users[i + 1]) && users[i + 1].correction?.severity !== 'stop' : undefined;
    if (c.severity === 'stop' && !fixed) unresolved += 1;
    notes.push({ said: turn.text, better: c.corrected, kind: 'mistake', fixed });
  });
  return { notes, unresolved };
}

/** Above the stage: how many of the scene's goals are done, and the next one to do. */
function UnitGoalBar({ scene, goalsMet }: { scene: UnitScene; goalsMet: string[] }) {
  const next = scene.goals.find((goal) => !goalsMet.includes(goal.id));
  const done = scene.goals.filter((goal) => goalsMet.includes(goal.id)).length;
  const label = t("Hedefler {{done}}/{{total}}", { done, total: scene.goals.length });
  return (
    <View style={styles.goalBar} accessible accessibilityLabel={label}>
      <View style={styles.goalBarRow}>
        <Text style={[styles.goalBarCount, done > 0 && { color: '#1E7A49' }]}>{label}</Text>
        <View style={styles.goalBarTrack}>
          {scene.goals.map((goal) => (
            <View key={goal.id} style={[styles.goalBarSeg, goalsMet.includes(goal.id) && styles.goalBarSegOn]} />
          ))}
        </View>
      </View>
      {next ? (
        <Text style={styles.goalBarNext} numberOfLines={1}>
          {t("Sıradaki: {{goal}}", { goal: loc(next.label) })} <Text style={styles.goalBarHint}>· {next.hint}</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  goalBar: { marginHorizontal: spacing.md, marginTop: 6, marginBottom: 4, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E2E6', gap: 6 },
  goalBarRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalBarCount: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: '#6B6B6B' },
  goalBarTrack: { flex: 1, flexDirection: 'row', gap: 5 },
  goalBarSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#E2E2E6' },
  goalBarSegOn: { backgroundColor: '#2FA568' },
  goalBarNext: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#111111' },
  goalBarHint: { fontFamily: fonts.bodyRegular, color: '#6B6B6B' },
  langNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: spacing.md, marginTop: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#EEF2FF' },
  langNoteText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 17, color: '#3730A3' },
  offerButton: { alignSelf: 'stretch', marginTop: 16, marginHorizontal: spacing.lg },
  closedCard: { alignSelf: 'stretch', marginHorizontal: spacing.lg, alignItems: 'center', gap: 10, padding: 22, borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  closedMivo: { width: 120, height: 120 },
  closedTitle: { fontFamily: fonts.headingBold, fontSize: 21, color: colors.textHeading, textAlign: 'center' },
  closedText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  closedPro: { alignSelf: 'stretch', alignItems: 'center', marginTop: 6, paddingVertical: 14, borderRadius: 999, backgroundColor: '#1F2A44' },
  closedProText: { fontFamily: fonts.headingBold, fontSize: 15, color: '#FCD34D' },
  closedPrimary: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6, paddingVertical: 14, borderRadius: 999, backgroundColor: colors.brand },
  closedPrimaryText: { fontFamily: fonts.headingBold, fontSize: 15, color: '#FFFFFF' },
  closedBack: { paddingVertical: 6 },
  hintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 6,
    marginRight: spacing.md,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  hintBtnText: { fontFamily: fonts.headingBold, fontSize: 12.5, color: '#B45309' },
  hintBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  hintSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: 10,
  },
  hintGrab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 4 },
  hintTitle: { fontFamily: fonts.headingBold, fontSize: 16, color: colors.textHeading },
  hintGoalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  hintGoalNo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: fonts.headingBold,
    fontSize: 12,
    overflow: 'hidden',
  },
  hintGoalText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 20, color: colors.textBody },
  hintSubTitle: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.textMuted, marginTop: 6 },
  hintPhrase: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radii.lg,
    backgroundColor: '#EEF2FF',
  },
  hintPhraseEn: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: colors.textHeading },
  hintPhraseTr: { fontFamily: fonts.bodyRegular, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  hintClose: { alignSelf: 'center', marginTop: 6, paddingHorizontal: 28, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.brand },
  hintCloseText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },
  twistStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: spacing.md,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.lg,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  twistEmoji: { fontSize: 20 },
  twistTitle: { fontFamily: fonts.headingBold, fontSize: 12.5, color: '#92400E' },
  twistHint: { fontFamily: fonts.bodyRegular, fontSize: 11.5, color: '#B45309', marginTop: 1 },
  sceneDoneStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.md,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.lg,
    backgroundColor: '#D1FAE5',
  },
  sceneDoneText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: '#065F46' },
  resultOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  resultCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 8,
  },
  resultStarsRow: { fontSize: 30, letterSpacing: 4 },
  resultTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.textHeading, textAlign: 'center' },
  resultSub: { fontFamily: fonts.bodyRegular, fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 19 },
  resultBtn: {
    marginTop: 10,
    backgroundColor: colors.brand,
    borderRadius: 999,
    paddingHorizontal: 40,
    paddingVertical: 13,
  },
  resultBtnText: { fontFamily: fonts.headingBold, fontSize: 15, color: '#FFFFFF' },
  ...voiceRoomStyles,
});
