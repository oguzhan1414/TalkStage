import Ionicons from '@expo/vector-icons/Ionicons';
import type { ScenarioEntry } from '@talkstage/shared-data/scenariosData';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../i18n';
import type { SceneAccess } from '../../lib/sceneProgress';
import { fonts } from '../../theme/tokens';

/**
 * A place opened on the map: the map stays behind, a sheet rises with the scene's picture, who Mivo plays, its level
 * and length, the story in one paragraph, what the learner will do, and one button that walks in (the scene's video
 * then its live part). A locked place says how it opens instead.
 */
export function PlaceSheet({
  scene,
  cover,
  stars,
  access,
  lockNote,
  onClose,
  onEnter,
}: {
  scene: ScenarioEntry | null;
  cover?: number;
  stars: number;
  access: SceneAccess;
  lockNote: string;
  onClose: () => void;
  onEnter: () => void;
}) {
  const insets = useSafeAreaInsets();
  const locked = access === 'locked';
  return (
    <Modal visible={!!scene} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.shade} onPress={onClose} accessibilityLabel={t("Kapat")} />
      {scene ? (
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
          <View style={styles.grab} />
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 14 }} showsVerticalScrollIndicator={false}>
            <View style={styles.headRow}>
              {cover ? <Image source={cover} style={styles.cover} resizeMode="cover" /> : <View style={[styles.cover, styles.coverEmpty]}><Text style={{ fontSize: 30 }}>{scene.emoji}</Text></View>}
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={styles.title} numberOfLines={2}>
                  {scene.titleTr}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {[scene.aiName, scene.level, t("~{{n}} dk", { n: scene.durationMin })].filter(Boolean).join(' · ')}
                </Text>
                <Text style={styles.stars}>
                  {'★'.repeat(stars)}
                  <Text style={{ color: '#D9D9DE' }}>{'★'.repeat(3 - stars)}</Text>
                </Text>
              </View>
            </View>
            {scene.situation || scene.description ? <Text style={styles.story}>{scene.situation || scene.description}</Text> : null}
            {scene.objectives?.length ? (
              <View style={styles.goals}>
                <Text style={styles.kicker}>{t("Bu sahnede")}</Text>
                {scene.objectives.slice(0, 4).map((o) => (
                  <View key={o.id} style={styles.goalRow}>
                    <View style={styles.goalDot} />
                    <Text style={styles.goalText}>{o.textTr || o.text}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {access === 'hard' ? (
              <View style={styles.note}>
                <Text style={styles.noteText}>{t("Bu sahne bir üst seviyeden: biraz zorlayabilir, ama deneyebilirsin.")}</Text>
              </View>
            ) : null}
          </ScrollView>
          {locked ? (
            <View style={[styles.enter, styles.enterLocked]}>
              <Ionicons name="lock-closed" size={18} color="#6B6B6B" />
              <Text style={[styles.enterText, { color: '#6B6B6B', fontSize: 14 }]} numberOfLines={2}>
                {lockNote}
              </Text>
            </View>
          ) : (
            <Pressable onPress={onEnter} style={({ pressed }) => [styles.enter, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button">
              <Ionicons name="mic" size={20} color="#FFFFFF" />
              <Text style={styles.enterText}>{stars > 0 ? t("Tekrar gir ve konuş") : t("İçeri gir ve konuş")}</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(17,17,17,0.25)' },
  sheet: { maxHeight: '78%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#E2E2E6' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cover: { width: 80, height: 80, borderRadius: 22 },
  coverEmpty: { backgroundColor: '#F5F5F7', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.headingBold, fontSize: 21, lineHeight: 26, color: '#111111' },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#6B6B6B' },
  stars: { fontSize: 15, color: '#F5A300' },
  story: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 21, color: '#4A4A4F' },
  goals: { gap: 8 },
  kicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1.2, color: '#8A8A90', textTransform: 'uppercase' },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  goalDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#8B6CF0', marginTop: 7 },
  goalText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: '#111111' },
  note: { padding: 12, borderRadius: 16, backgroundColor: '#FFF4D6' },
  noteText: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 19, color: '#6B4E00' },
  enter: { height: 62, borderRadius: 31, backgroundColor: '#111111', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  enterLocked: { backgroundColor: '#F5F5F7' },
  enterText: { flexShrink: 1, fontFamily: fonts.headingBold, fontSize: 17, color: '#FFFFFF', textAlign: 'center' },
});
