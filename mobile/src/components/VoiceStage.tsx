import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { coachImages } from '../assets/images';
import { type MivoStageState } from '../assets/videos';
import { type useConversationSocket } from '../hooks/useConversationSocket';
import { getLocale, t } from '../i18n';
import { api } from '../lib/api';
import { haptics } from '../lib/haptics';
import { fonts } from '../theme/tokens';
import { MivoStage } from './MivoStage';
import { FadeIn } from './path/anim';
import { splitQuotes, TranscriptReviewCard, VoiceRoomThread, type DisplayBubble } from './VoiceRoomUI';

/**
 * The voice room as a stage: one thing on screen at a time.
 * - Mivo talks: only the big animated Mivo (rings spread while he speaks), no text at all, not even English.
 * - Then only the question the learner has to answer, on one card (listen again, translate on demand).
 * - The learner taps the mic once to talk and once to stop; what they say shows live under the card.
 * - Their answer stays for a moment on a black bubble with a one-line "Daha doğal" fix when needed, then slides away
 *   and Mivo talks again. Nothing piles up: the clock button opens the conversation so far.
 */

type Voice = ReturnType<typeof useConversationSocket>;

const INK = '#111111';
const MUTED = '#8A8A90';
const PURPLE = '#5B3FD0';
const RED = '#FF385C';
const GOLD = '#F5A300';
/** The answer card stays this long after Mivo starts talking again, then the stage is his alone. */
const ANSWER_HOLD_MS = 3200;
/** Silence before "Ne desem?" opens by itself. */
const HINT_AUTO_OPEN_MS = 10000;

/** Words that only English questions are made of; a sentence needs one of them and no letters outside A–Z. */
const EN_WORDS = new Set(
  'you your what what\'s do does did is are was were how would could can will where when why who which have has like want the a an to it this that there any some about tell'.split(' ')
);
function looksEnglish(sentence: string) {
  if (/[^\x00-\x7F’‘“”…—–]/.test(sentence)) return false;
  return sentence
    .toLowerCase()
    .split(/[^a-z']+/)
    .some((w) => EN_WORDS.has(w));
}

/**
 * The one line the learner has to answer: the last English question in Mivo's turn, or an English question he quotes
 * inside a sentence in the learner's language. Narration and explanations (in any language) never show.
 */
export function questionOf(text: string): string | null {
  if (!text) return null;
  const candidates: string[] = [];
  for (const part of splitQuotes(text)) {
    const pieces = part.quote ? [part.text] : part.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];
    for (const raw of pieces) {
      const s = raw.trim();
      if (s.endsWith('?') && looksEnglish(s)) candidates.push(s);
    }
  }
  return candidates.length ? candidates[candidates.length - 1] : null;
}

function Rings({ size, active, color }: { size: number; active: boolean; color: string }) {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!active) {
      vals.forEach((v) => v.setValue(0));
      return;
    }
    const loops = vals.map((v, k) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(k * 800),
          Animated.timing(v, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [active, vals]);
  if (!active) return null;
  return (
    <>
      {vals.map((v, k) => (
        <Animated.View
          key={k}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: color,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
          }}
        />
      ))}
    </>
  );
}

function Bars() {
  const vals = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = vals.map((v, k) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(k * 110),
          Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.3, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View style={styles.bars}>
      {vals.map((v, k) => (
        <Animated.View key={k} style={[styles.bar, { transform: [{ scaleY: v }] }]} />
      ))}
    </View>
  );
}

/** The big talk button: black to talk, red (with a halo that follows the voice) while listening, grey while Mivo talks. */
function Mic({ state, levelDb, onPress }: { state: 'off' | 'idle' | 'rec'; levelDb: number; onPress: () => void }) {
  const level = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const target = state === 'rec' ? Math.max(0, Math.min(1, (levelDb + 55) / 45)) : 0;
    Animated.timing(level, { toValue: target, duration: 90, useNativeDriver: true }).start();
  }, [levelDb, state, level]);
  return (
    <Pressable
      onPress={() => {
        if (state === 'off') return;
        haptics.light();
        onPress();
      }}
      disabled={state === 'off'}
      hitSlop={10}
      style={({ pressed }) => [styles.micWrap, pressed && state !== 'off' && { transform: [{ scale: 0.95 }] }]}
      accessibilityRole="button"
      accessibilityLabel={state === 'rec' ? t("Kaydı bitir ve gönder") : t("Konuşmak için mikrofona dokun")}
    >
      {state === 'rec' ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.micHalo,
            { opacity: level.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }), transform: [{ scale: level.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] },
          ]}
        />
      ) : null}
      <View style={[styles.mic, state === 'rec' && styles.micRec, state === 'off' && styles.micOff]}>
        {state === 'rec' ? <View style={styles.micStop} /> : <Ionicons name="mic" size={32} color={state === 'off' ? '#9A9AA0' : '#FFFFFF'} />}
      </View>
    </Pressable>
  );
}

export function VoiceStage({
  voice,
  aiName,
  bubbles,
  pronounce,
  onWordPress,
  celebrate,
  timeWarning,
}: {
  voice: Voice;
  aiName: string;
  /** The whole conversation, shown only in the history sheet. */
  bubbles: DisplayBubble[];
  pronounce: (text: string) => unknown;
  onWordPress: (word: string, sentence: string) => void;
  celebrate?: boolean;
  timeWarning?: number | null;
}) {
  const {
    turnPhase,
    turns,
    interimText,
    correction,
    micLevelDb,
    startTurn,
    stopTurn,
    redoTurn,
    confirmTranscript,
    retryLastTurn,
    pendingTranscript,
    pendingWords,
    pendingConfidence,
    suggestedReplies,
    suggestedRepliesTr,
    coachTipTr,
    hintVisible,
    setHintVisible,
    replayAiAudio,
    hasReplayableAudio,
    audioNotice,
  } = voice;
  const { height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [draft, setDraft] = useState('');
  const [edited, setEdited] = useState('');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setEdited(pendingTranscript ?? '');
    setEditing(false);
  }, [pendingTranscript]);

  const lastAssistant = [...turns].reverse().find((turn) => turn.role === 'assistant');
  const lastUserIndex = turns.map((turn) => turn.role).lastIndexOf('user');
  const lastUser = lastUserIndex >= 0 ? turns[lastUserIndex] : null;
  const question = useMemo(() => questionOf(lastAssistant?.text ?? ''), [lastAssistant?.text]);
  const learnerTurn = turnPhase === 'thinking_time' || turnPhase === 'recording' || turnPhase === 'reviewing';

  // The answer card: from the moment the learner hands their sentence over until a little after Mivo starts talking.
  // The sentence only joins `turns` when Mivo's whole reply is done (turn.complete); until then it is the final
  // transcript (interimText) with the live correction.
  const [answerHeld, setAnswerHeld] = useState(false);
  const wasLearnerTurn = useRef(learnerTurn);
  useEffect(() => {
    if (learnerTurn) setAnswerHeld(false);
    else if (wasLearnerTurn.current) setAnswerHeld(true);
    wasLearnerTurn.current = learnerTurn;
  }, [learnerTurn]);
  const answer = !learnerTurn && interimText ? { text: interimText, correction } : lastUser ? { text: lastUser.text, correction: lastUser.correction ?? null } : null;
  const fix = answer?.correction ?? null;
  useEffect(() => {
    if (turnPhase !== 'ai_speaking' || !answerHeld) return;
    // A correction that lands late restarts the clock, so there is time to read it.
    const id = setTimeout(() => setAnswerHeld(false), ANSWER_HOLD_MS);
    return () => clearTimeout(id);
  }, [turnPhase, answerHeld, fix?.corrected]);
  const showAnswer = !!answer && answerHeld && (turnPhase === 'ai_thinking' || turnPhase === 'ai_speaking');

  // Translation of the question, on demand only.
  const [translation, setTranslation] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [showTr, setShowTr] = useState(false);
  useEffect(() => {
    setTranslation(null);
    setShowTr(false);
  }, [question]);
  const translate = async () => {
    if (showTr) {
      setShowTr(false);
      return;
    }
    setShowTr(true);
    if (translation || !question) return;
    setTranslating(true);
    try {
      const r = await api.post<{ translation: string }>('/translate/text', { text: question, target: getLocale() });
      setTranslation(r.translation);
    } catch {
      setTranslation(null);
      setShowTr(false);
    } finally {
      setTranslating(false);
    }
  };

  const hasHint = suggestedReplies.length > 0 || !!coachTipTr;
  useEffect(() => {
    if (turnPhase !== 'thinking_time' || !hasHint || hintVisible) return;
    const id = setTimeout(() => setHintVisible(true), HINT_AUTO_OPEN_MS);
    return () => clearTimeout(id);
  }, [turnPhase, hasHint, hintVisible, setHintVisible]);
  const [hintIndex, setHintIndex] = useState(0);
  useEffect(() => setHintIndex(0), [suggestedReplies]);

  // The stage: big while Mivo has the floor, smaller when a card is up.
  const cardUp = (learnerTurn && !!question) || showAnswer || turnPhase === 'reviewing';
  const stageSize = Math.round(Math.min(cardUp ? 170 : 250, winH * (cardUp ? 0.2 : 0.3)));
  const stageState: MivoStageState = celebrate
    ? 'happy'
    : turnPhase === 'recording'
      ? 'listening'
      : turnPhase === 'ai_speaking'
        ? 'speaking'
        : turnPhase === 'ai_thinking'
          ? 'thinking'
          : 'idle';
  const micState: 'off' | 'idle' | 'rec' = turnPhase === 'recording' ? 'rec' : turnPhase === 'thinking_time' ? 'idle' : 'off';

  return (
    <View style={styles.root}>
      <Pressable onPress={() => setHistoryOpen(true)} hitSlop={8} style={styles.historyBtn} accessibilityRole="button" accessibilityLabel={t("Sohbet geçmişi")}>
        <Ionicons name="time-outline" size={19} color={INK} />
      </Pressable>

      <View style={[styles.stageArea, { paddingTop: cardUp ? 4 : 24 }]}>
        <View style={{ width: stageSize, height: stageSize, alignItems: 'center', justifyContent: 'center' }}>
          <Rings size={stageSize} active={turnPhase === 'ai_speaking'} color="rgba(91,63,208,0.28)" />
          <View style={[styles.stage, { width: stageSize, height: stageSize, borderRadius: stageSize / 2 }]}>
            <MivoStage state={stageState} height={stageSize} fit="cover" zoom={1.25} />
          </View>
        </View>
        {turnPhase === 'ai_speaking' && !showAnswer ? (
          <View style={styles.speakingRow}>
            <Bars />
            <Text style={styles.speakingText}>{t("{{aiName}} konuşuyor", { aiName })}</Text>
            <Bars />
          </View>
        ) : turnPhase === 'ai_thinking' && !showAnswer ? (
          <View style={styles.speakingRow}>
            <ActivityIndicator size="small" color={PURPLE} />
            <Text style={styles.speakingText}>{t("{{aiName}} düşünüyor", { aiName })}</Text>
          </View>
        ) : null}
        {timeWarning ? (
          <View style={styles.timeStrip}>
            <Ionicons name="hourglass-outline" size={14} color="#B45309" />
            <Text style={styles.timeText}>{t("Son 1 dakika: cümleni tamamla.")}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cards}>
        {learnerTurn && question ? (
          <FadeIn key={`q-${question}`} from={16} duration={320}>
            <View style={styles.qCard}>
              <Text style={styles.qKicker}>{t("{{aiName}} soruyor", { aiName })}</Text>
              <Text style={styles.qText}>{question}</Text>
              {showTr ? translating ? <ActivityIndicator size="small" color={MUTED} style={{ alignSelf: 'flex-start' }} /> : translation ? <Text style={styles.qTr}>{translation}</Text> : null : null}
              <View style={styles.qActions}>
                <Pressable
                  onPress={() => (hasReplayableAudio ? replayAiAudio() : pronounce(question))}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Ionicons name="volume-medium-outline" size={15} color={INK} />
                  <Text style={styles.chipText}>{t("Tekrar dinle")}</Text>
                </Pressable>
                {getLocale() !== 'en' ? (
                  <Pressable onPress={translate} style={({ pressed }) => [styles.chip, showTr && styles.chipOn, pressed && styles.pressed]} accessibilityRole="button">
                    <Text style={[styles.chipText, showTr && { color: '#FFFFFF' }]}>Aa {t("Çevir")}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </FadeIn>
        ) : null}

        {turnPhase === 'recording' && interimText ? (
          <View style={styles.liveRow}>
            <Text style={styles.liveText}>{interimText}</Text>
          </View>
        ) : null}

        {turnPhase === 'reviewing' ? (
          <TranscriptReviewCard
            pendingTranscript={pendingTranscript}
            pendingWords={pendingWords}
            pendingConfidence={pendingConfidence}
            editedTranscript={edited}
            isEditing={editing}
            onChangeText={setEdited}
            onStartEditing={() => setEditing(true)}
            onConfirm={() => confirmTranscript(edited)}
            onRedo={redoTurn}
          />
        ) : null}

        {showAnswer && answer ? (
          <FadeIn key={`a-${answer.text}`} from={12} duration={260} style={{ gap: 10 }}>
            <View style={styles.answerRow}>
              <Text style={styles.answerText}>{answer.text}</Text>
            </View>
            {/* Unit-end scene tiers: 'stop' = Mivo stopped for a retry (red), 'natural' = correct but more natural
                phrasing exists, 'minor' = small slip, kept for the summary and not shown during the scene. */}
            {fix?.has_error && fix.corrected && fix.severity !== 'minor' ? (
              <FadeIn from={8} duration={240}>
                <View style={styles.fixCard}>
                  {/* The coach gives every note (Mivo is the friend and never judges). */}
                  <Image source={fix.severity === 'stop' ? coachImages.fix : coachImages.natural} style={styles.coachAvatar} resizeMode="contain" accessibilityIgnoresInvertColors />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.fixKicker, fix.severity === 'stop' && styles.fixKickerStop]}>
                      {fix.severity === 'stop' ? t("Düzelt ve tekrar söyle") : t("Daha doğal")}
                    </Text>
                    <Text style={styles.fixText}>{fix.corrected}</Text>
                    {fix.severity === 'natural' ? <Text style={styles.fixNote}>{t("Seninki de doğru, hata değil.")}</Text> : null}
                  </View>
                  <Pressable onPress={() => pronounce(fix.corrected)} hitSlop={6} style={[styles.fixListen, fix.severity === 'stop' && styles.fixListenStop]} accessibilityRole="button" accessibilityLabel={t("Dinle")}>
                    <Ionicons name="volume-medium" size={16} color={fix.severity === 'stop' ? '#B4232A' : '#9A6200'} />
                  </Pressable>
                </View>
              </FadeIn>
            ) : fix && !fix.has_error ? (
              <View style={styles.okRow}>
                <Image source={coachImages.ok} style={styles.coachOk} resizeMode="contain" accessibilityIgnoresInvertColors />
                <Text style={styles.okText}>{t("Harika, doğru söyledin!")}</Text>
              </View>
            ) : null}
          </FadeIn>
        ) : null}

        {learnerTurn && hintVisible && hasHint && turnPhase !== 'reviewing' ? (
          <FadeIn key={`h-${hintIndex}`} from={10} duration={240}>
            <View style={styles.hintCard}>
              <View style={styles.hintHead}>
                <Image source={coachImages.hint} style={styles.coachHint} resizeMode="contain" accessibilityIgnoresInvertColors />
                <Text style={styles.hintKicker}>{t("Söylemeyi dene")}</Text>
                {suggestedReplies.length > 1 ? (
                  <Pressable onPress={() => setHintIndex((n) => (n + 1) % suggestedReplies.length)} hitSlop={8}>
                    <Text style={styles.hintMore}>{t("→ başka örnek")}</Text>
                  </Pressable>
                ) : null}
              </View>
              {coachTipTr ? <Text style={styles.hintTip}>{coachTipTr}</Text> : null}
              {suggestedReplies.length ? (
                <Pressable onPress={() => pronounce(suggestedReplies[hintIndex % suggestedReplies.length])} style={styles.hintLine} accessibilityRole="button">
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hintText}>{suggestedReplies[hintIndex % suggestedReplies.length]}</Text>
                    {suggestedRepliesTr[hintIndex % suggestedReplies.length] ? <Text style={styles.hintTr}>{suggestedRepliesTr[hintIndex % suggestedReplies.length]}</Text> : null}
                  </View>
                  <Ionicons name="volume-medium-outline" size={16} color={INK} />
                </Pressable>
              ) : null}
            </View>
          </FadeIn>
        ) : null}

        {turnPhase === 'error' ? (
          <View style={styles.errorRow}>
            <Pressable onPress={retryLastTurn} style={({ pressed }) => [styles.retry, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.retryText}>{t("Tekrar Dene")}</Text>
            </Pressable>
            <Pressable onPress={redoTurn} hitSlop={8} accessibilityRole="button">
              <Text style={styles.redoText}>{t("Tekrar Söyle")}</Text>
            </Pressable>
          </View>
        ) : null}
        {audioNotice ? <Text style={styles.notice}>{audioNotice}</Text> : null}
      </View>

      {turnPhase !== 'reviewing' ? (
        <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          {keyboard && (turnPhase === 'thinking_time' || turnPhase === 'error') ? (
            <View style={styles.typeRow}>
              <TextInput value={draft} onChangeText={setDraft} maxLength={2000} placeholder={t("İngilizce yaz…")} accessibilityLabel={t("Mivo'ya mesaj")} style={styles.typeInput} multiline />
              <Pressable
                disabled={!draft.trim()}
                onPress={() => {
                  confirmTranscript(draft);
                  setDraft('');
                }}
                style={styles.typeSend}
                accessibilityRole="button"
                accessibilityLabel={t("Mesajı gönder")}
              >
                <Ionicons name="send" size={18} color={draft.trim() ? INK : '#C4C4CA'} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.dockRow}>
            <View style={styles.dockSide}>
              {learnerTurn && hasHint ? (
                <Pressable onPress={() => setHintVisible((v) => !v)} style={({ pressed }) => [styles.sidePill, hintVisible && styles.sidePillOn, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t("İpucu")}>
                  <Ionicons name={hintVisible ? 'bulb' : 'bulb-outline'} size={16} color={GOLD} />
                  <Text style={styles.sidePillText}>{t("Ne desem?")}</Text>
                </Pressable>
              ) : null}
            </View>
            <Mic state={micState} levelDb={micLevelDb} onPress={turnPhase === 'recording' ? stopTurn : startTurn} />
            <View style={[styles.dockSide, { alignItems: 'flex-end' }]}>
              {turnPhase === 'thinking_time' || turnPhase === 'error' ? (
                <Pressable onPress={() => setKeyboard((v) => !v)} style={({ pressed }) => [styles.sideRound, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t("Mesaj yaz")}>
                  <Ionicons name="keypad-outline" size={18} color={keyboard ? INK : MUTED} />
                </Pressable>
              ) : null}
            </View>
          </View>
          <Text style={[styles.dockText, micState === 'rec' && { color: INK, fontFamily: fonts.headingSemiBold }]}>
            {micState === 'rec' ? t("Dinliyorum… bitince dokun") : micState === 'idle' ? t("Konuşmak için dokun") : t("{{aiName}} bitince sıra sende", { aiName })}
          </Text>
        </View>
      ) : null}

      <Modal visible={historyOpen} animationType="slide" transparent onRequestClose={() => setHistoryOpen(false)}>
        <View style={styles.sheetShade}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{t("Sohbet geçmişi")}</Text>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={10} style={styles.sheetClose} accessibilityRole="button" accessibilityLabel={t("Kapat")}>
                <Ionicons name="close" size={20} color={INK} />
              </Pressable>
            </View>
            <View style={{ flex: 1 }}>
              <VoiceRoomThread bubbles={bubbles} aiName={aiName} onWordPress={onWordPress} onListen={(text) => void pronounce(text)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  historyBtn: {
    position: 'absolute',
    right: 16,
    top: 4,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  stageArea: { alignItems: 'center', gap: 14 },
  stage: { overflow: 'hidden', backgroundColor: '#F1ECFF', alignItems: 'center', justifyContent: 'center' },
  speakingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 24 },
  speakingText: { fontFamily: fonts.headingBold, fontSize: 14, color: PURPLE },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 18 },
  bar: { width: 4, height: 18, borderRadius: 2, backgroundColor: PURPLE },
  timeStrip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#FFF4D6' },
  timeText: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: '#B45309' },
  cards: { flex: 1, paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  qCard: {
    padding: 18,
    paddingBottom: 14,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    gap: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  qKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1.2, color: PURPLE, textTransform: 'uppercase' },
  qText: { fontFamily: fonts.headingBold, fontSize: 23, lineHeight: 29, letterSpacing: -0.4, color: INK },
  qTr: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: '#6B6B6B' },
  qActions: { flexDirection: 'row', gap: 8 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#F5F5F7', flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: INK },
  chipText: { fontFamily: fonts.headingBold, fontSize: 12, color: INK },
  pressed: { transform: [{ scale: 0.97 }] },
  liveRow: { alignSelf: 'flex-end', maxWidth: '82%', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 22, borderBottomRightRadius: 6, backgroundColor: 'rgba(17,17,17,0.06)' },
  liveText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#6B6B6B' },
  answerRow: { alignSelf: 'flex-end', maxWidth: '84%', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 24, borderBottomRightRadius: 6, backgroundColor: INK },
  answerText: { fontFamily: fonts.headingBold, fontSize: 17, lineHeight: 23, color: '#FFFFFF' },
  fixCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  fixKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1, color: '#9A6200', textTransform: 'uppercase' },
  fixText: { fontFamily: fonts.headingBold, fontSize: 16, lineHeight: 21, color: INK },
  fixListen: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFF4D6', alignItems: 'center', justifyContent: 'center' },
  coachAvatar: { width: 46, height: 46 },
  coachOk: { width: 30, height: 30 },
  coachHint: { width: 34, height: 34 },
  fixKickerStop: { color: '#B4232A' },
  fixListenStop: { backgroundColor: '#FFE6E2' },
  fixNote: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#6B6B6B' },
  okRow: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6 },
  okText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: '#16A34A' },
  hintCard: { padding: 14, borderRadius: 22, backgroundColor: '#FFFBEF', borderWidth: 1, borderColor: '#F7E3AE', gap: 8 },
  hintHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintKicker: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1, color: '#9A6200', textTransform: 'uppercase' },
  hintMore: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: '#9A6200' },
  hintTip: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 19, color: '#6B6B6B' },
  hintLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hintText: { fontFamily: fonts.headingBold, fontSize: 16, color: INK },
  hintTr: { fontFamily: fonts.bodyMedium, fontSize: 13, color: MUTED, marginTop: 2 },
  errorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  retry: { height: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },
  redoText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: MUTED },
  notice: { fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED, textAlign: 'center' },
  dock: { paddingHorizontal: 20, gap: 8, alignItems: 'stretch' },
  dockRow: { flexDirection: 'row', alignItems: 'center' },
  dockSide: { flex: 1 },
  sidePill: {
    alignSelf: 'flex-start',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sidePillOn: { backgroundColor: '#FFF4D6' },
  sidePillText: { fontFamily: fonts.headingBold, fontSize: 13, color: INK },
  sideRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  micWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  micHalo: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,56,92,0.22)' },
  mic: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  micRec: { backgroundColor: RED, shadowColor: RED, shadowOpacity: 0.35 },
  micOff: { backgroundColor: '#E6E6EA', shadowOpacity: 0, elevation: 0 },
  micStop: { width: 26, height: 26, borderRadius: 7, backgroundColor: '#FFFFFF' },
  dockText: { textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED },
  typeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  typeInput: { flex: 1, minHeight: 44, maxHeight: 110, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#FFFFFF', fontFamily: fonts.bodyMedium, fontSize: 15, color: INK },
  typeSend: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  sheetShade: { flex: 1, backgroundColor: 'rgba(17,17,17,0.35)', justifyContent: 'flex-end' },
  sheet: { height: '82%', backgroundColor: '#F5F5F7', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  sheetTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: INK },
  sheetClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
