import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { coachImages } from '../assets/images';
import { loc } from '../data/path/types';
import type { UnitScene } from '../data/path/unitScenes';
import { t } from '../i18n';
import { fonts, neutral } from '../theme/tokens';

export type UnitSceneNote = { said: string; better: string; kind: 'natural' | 'mistake'; fixed?: boolean };

export type UnitSceneOutcome = {
  /** 0 = try again (the step stays open), 2-3 = the step is done. */
  stars: 0 | 2 | 3;
  goalsMet: string[];
  seconds: number;
  sentences: number;
  wordsUsed: number;
  wordsTotal: number;
  notes: UnitSceneNote[];
  /** Failed attempts so far, this one included (0 on success). */
  attempts: number;
};

/** Failed attempts after which "Yine de geç" appears. */
export const UNIT_SCENE_SKIP_AFTER = 3;

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
}

/** The end of a unit-end scene: stars or "almost", the goals, the notes (more natural / mistakes), what next. */
export function UnitSceneResult({
  scene,
  outcome,
  summary,
  onContinue,
  onRetry,
  onSkip,
  onExit,
}: {
  scene: UnitScene;
  outcome: UnitSceneOutcome;
  /** Mivo's short summary from the server, when it sent one. */
  summary?: string | null;
  onContinue: () => void;
  onRetry: () => void;
  onSkip: () => void;
  onExit: () => void;
}) {
  const passed = outcome.stars >= 2;
  const missing = scene.goals.filter((g) => !outcome.goalsMet.includes(g.id));
  const natural = outcome.notes.filter((n) => n.kind === 'natural');
  const mistakes = outcome.notes.filter((n) => n.kind === 'mistake');
  const lead = passed
    ? summary || (outcome.stars === 3 ? t("Bütün hedefleri yaptın. Bu konuşmaya gerçek hayatta hazırsın.") : t("Sahneyi tamamladın. 3. yıldız için bütün hedefleri yap ve düzeltilen cümleyi doğru söyle."))
    : missing.length === scene.goals.length
      ? t("Bu sefer hedeflere ulaşamadık. Giriş kartındaki yapıları kullanmayı dene, 3-4 dakika sürer.")
      : t("Güzel başladın. {{n}} hedef eksik kaldı; bir tur daha dene.", { n: missing.length });

  return (
    <View style={styles.overlay}>
      <SafeAreaView style={styles.sheet} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.head}>
            {/* The result is the coach's: Mivo (the friend) never grades. */}
            <Image source={passed ? coachImages.review : coachImages.patient} style={styles.coach} resizeMode="contain" accessibilityIgnoresInvertColors />
            {passed ? (
              <View style={styles.stars} accessible accessibilityLabel={t("3 yıldızdan {{n}}", { n: outcome.stars })}>
                {[1, 2, 3].map((i) => (
                  <Ionicons key={i} name={i <= outcome.stars ? 'star' : 'star-outline'} size={i === 2 ? 40 : 32} color="#F5B82E" />
                ))}
              </View>
            ) : null}
            <Text style={styles.title}>
              {passed ? t("{{name}} ile sahneyi bitirdin!", { name: scene.partner }) : t("Neredeyse oldu")}
            </Text>
            <Text style={styles.lead}>{lead}</Text>
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{formatTime(outcome.seconds)}</Text>
              <Text style={styles.statLabel}>{t("dakika")}</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{outcome.sentences}</Text>
              <Text style={styles.statLabel}>{t("cümle söyledin")}</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>
                {outcome.wordsUsed}/{outcome.wordsTotal}
              </Text>
              <Text style={styles.statLabel}>{t("ünite kelimesi")}</Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.section}>
              {t("Hedefler {{done}}/{{total}}", { done: outcome.goalsMet.length, total: scene.goals.length })}
            </Text>
            {scene.goals.map((goal) => {
              const done = outcome.goalsMet.includes(goal.id);
              return (
                <View key={goal.id} style={[styles.goal, done ? styles.goalDone : styles.goalOpen]}>
                  <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={done ? '#1E7A49' : neutral.lineStrong} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.goalText, done && { color: '#14532D' }]}>{loc(goal.label)}</Text>
                    {!done ? <Text style={styles.goalHint}>{t("Örnek yapı: {{hint}}", { hint: goal.hint })}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>

          {natural.length || mistakes.length ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.section}>{t("Notların")}</Text>
              {natural.map((n, i) => (
                <View key={`n-${i}`} style={[styles.note, { backgroundColor: '#FFF4D6' }]}>
                  <View style={styles.noteHead}>
                    <Image source={coachImages.natural} style={styles.noteCoach} resizeMode="contain" />
                    <Text style={[styles.noteKicker, { color: '#8A5A00' }]}>{t("Daha doğal")}</Text>
                  </View>
                  <Text style={styles.noteText}>
                    “{n.said}” → <Text style={styles.noteBetter}>“{n.better}”</Text>
                  </Text>
                </View>
              ))}
              {mistakes.map((n, i) => (
                <View key={`m-${i}`} style={[styles.note, { backgroundColor: '#FFE6E2' }]}>
                  <View style={styles.noteHead}>
                    <Image source={n.fixed ? coachImages.ok : coachImages.fix} style={styles.noteCoach} resizeMode="contain" />
                    <Text style={[styles.noteKicker, { color: '#B4232A' }]}>{n.fixed ? t("Hata · düzelttin") : t("Hata")}</Text>
                  </View>
                  <Text style={styles.noteText}>
                    “{n.said}” → <Text style={styles.noteBetter}>“{n.better}”</Text>
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {!passed ? (
            <View style={styles.info}>
              <Ionicons name="information-circle-outline" size={18} color={neutral.body} />
              <Text style={styles.infoText}>
                {outcome.attempts >= UNIT_SCENE_SKIP_AFTER
                  ? t("Bu adımı şimdilik geçip sonra yeniden oynayabilirsin.")
                  : t("Bu adım yolda açık kalır. {{n}}. denemeden sonra \"Yine de geç\" seçeneği çıkar.", { n: UNIT_SCENE_SKIP_AFTER })}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.actions}>
          {passed ? (
            <Pressable onPress={onContinue} style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]} accessibilityRole="button">
              <Text style={styles.primaryText}>{t("Yola devam et")}</Text>
            </Pressable>
          ) : (
            <>
              <Pressable onPress={onRetry} style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]} accessibilityRole="button">
                <Text style={styles.primaryText}>{t("Tekrar dene")}</Text>
              </Pressable>
              {outcome.attempts >= UNIT_SCENE_SKIP_AFTER ? (
                <Pressable onPress={onSkip} style={styles.secondary} accessibilityRole="button">
                  <Text style={styles.secondaryText}>{t("Yine de geç")}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={onExit} style={styles.secondary} accessibilityRole="button">
                <Text style={styles.secondaryText}>{t("Şimdilik çık")}</Text>
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: neutral.white },
  sheet: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 36, paddingBottom: 20, gap: 18 },
  head: { alignItems: 'center', gap: 10 },
  coach: { width: 120, height: 120 },
  stars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noteCoach: { width: 26, height: 26 },
  title: { fontFamily: fonts.headingBold, fontSize: 23, color: neutral.ink, textAlign: 'center' },
  lead: { fontFamily: fonts.bodyRegular, fontSize: 14.5, lineHeight: 21, color: neutral.body, textAlign: 'center', maxWidth: 330 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: 16, backgroundColor: neutral.surfaceAlt },
  statNum: { fontFamily: fonts.headingBold, fontSize: 19, color: neutral.ink, fontVariant: ['tabular-nums'] },
  statLabel: { fontFamily: fonts.bodyRegular, fontSize: 12, color: neutral.muted, textAlign: 'center' },
  section: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: neutral.muted },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
  goalDone: { backgroundColor: '#E3F6EB' },
  goalOpen: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: neutral.lineStrong },
  goalText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: neutral.ink },
  goalHint: { fontFamily: fonts.bodyRegular, fontSize: 12.5, color: neutral.muted, marginTop: 2 },
  note: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 13, gap: 3 },
  noteKicker: { fontFamily: fonts.headingBold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' },
  noteText: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: neutral.body },
  noteBetter: { fontFamily: fonts.headingBold, color: neutral.ink },
  info: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: neutral.surfaceAlt },
  infoText: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, color: neutral.body },
  actions: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 4 },
  primary: { height: 56, borderRadius: 28, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
  secondary: { height: 46, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.headingSemiBold, fontSize: 15, color: neutral.body },
});
