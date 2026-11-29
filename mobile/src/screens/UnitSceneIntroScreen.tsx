import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { mivoImages } from '../assets/images';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { unitSceneFor } from '../data/path/unitScenes';
import { loc } from '../data/path/types';
import { t } from '../i18n';
import { useTrackScreenView } from '../lib/analytics';
import type { UnitSceneIntroScreenProps } from '../navigation/types';
import { fonts, neutral } from '../theme/tokens';

const LAV = '#EFEAFF';
const LAV_INK = '#5B3DD6';

/**
 * The card before a unit-end scene: what happens, who the learner talks to, what to do and how long it takes.
 * Written and silent (no voice, no cost); Mivo then opens the room straight with the scene.
 */
export function UnitSceneIntroScreen({ navigation, route }: UnitSceneIntroScreenProps) {
  const { unitFocus } = route.params;
  const scene = unitSceneFor(unitFocus.sceneId);
  const { transitionTo } = useMivoTransition();
  useTrackScreenView('unit_scene_intro', { step_id: unitFocus.stepId });
  const unitNo = /-u(\d+)-/.exec(unitFocus.stepId)?.[1];

  const start = () =>
    transitionTo(() => navigation.replace('FreeChatRoom', { unitFocus, origin: 'path' }), t("Mivo hazırlanıyor…"));

  // No written scene (should not happen: the path only opens this card for one): go straight to the room.
  useEffect(() => {
    if (!scene) navigation.replace('FreeChatRoom', { unitFocus, origin: 'path' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!scene) return null;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel={t("Kapat")}>
          <Ionicons name="close" size={20} color={neutral.ink} />
        </Pressable>
        <Text style={styles.kicker}>{unitNo ? t("Ünite {{n}} · Son adım", { n: unitNo }) : t("Ünite sonu")}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.art}>
          <View style={styles.person}>
            <View style={[styles.avatar, { backgroundColor: '#2FA568' }]}>
              <Text style={styles.avatarText}>{t("Sen").slice(0, 1)}</Text>
            </View>
            <Text style={styles.personName}>{t("Sen")}</Text>
          </View>
          <Ionicons name="chatbubbles-outline" size={26} color={LAV_INK} />
          <View style={styles.person}>
            <View style={[styles.avatar, { backgroundColor: '#FFFFFF' }]}>
              <Image source={mivoImages.idle} style={styles.mivo} resizeMode="contain" />
            </View>
            <Text style={styles.personName}>{scene.partner}</Text>
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.title}>{unitFocus.situation || unitFocus.title}</Text>
          <Text style={styles.intro}>{loc(scene.intro)}</Text>
          <Text style={styles.who}>
            {t("Karşındaki: {{name}} · {{role}}", { name: scene.partner, role: loc(scene.partnerRole) })}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={styles.section}>{t("Bu sahnede yapacakların")}</Text>
          {scene.goals.map((goal) => (
            <View key={goal.id} style={styles.goal}>
              <View style={styles.goalDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.goalLabel}>{loc(goal.label)}</Text>
                <Text style={styles.goalHint}>{goal.hint}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.chips}>
          <View style={styles.chip}>
            <Ionicons name="time-outline" size={15} color={neutral.body} />
            <Text style={styles.chipText}>{t("≈ {{m}} dakika", { m: scene.minutes })}</Text>
          </View>
          <View style={styles.chip}>
            <Ionicons name="mic-outline" size={15} color={neutral.body} />
            <Text style={styles.chipText}>{t("Mivo'yla İngilizce sohbet")}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.footNote}>{t("Takılırsan Atlas'ın \"Ne desem?\" ipucu var. Hatalar sohbeti bölmez; notları sonda görürsün.")}</Text>
        <Pressable onPress={start} style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]} accessibilityRole="button">
          <Text style={styles.ctaText}>{t("Sahneye başla")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: neutral.white },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  close: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: neutral.line, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: neutral.muted },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20 },
  art: { height: 140, borderRadius: 24, backgroundColor: LAV, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  person: { alignItems: 'center', gap: 6 },
  avatar: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.headingBold, fontSize: 22, color: '#FFFFFF' },
  mivo: { width: 52, height: 52 },
  personName: { fontFamily: fonts.headingSemiBold, fontSize: 12.5, color: neutral.body },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 31, color: neutral.ink },
  intro: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 22, color: neutral.body },
  who: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: LAV_INK },
  section: { fontFamily: fonts.headingSemiBold, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: neutral.muted },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 16, backgroundColor: neutral.surfaceAlt },
  goalDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: neutral.lineStrong },
  goalLabel: { fontFamily: fonts.bodyMedium, fontSize: 14.5, color: neutral.ink },
  goalHint: { fontFamily: fonts.bodyRegular, fontSize: 12.5, color: neutral.muted, marginTop: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: neutral.line },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: neutral.body },
  footer: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8, gap: 10 },
  footNote: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18, color: neutral.muted, textAlign: 'center' },
  cta: { height: 56, borderRadius: 28, backgroundColor: neutral.ink, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.headingBold, fontSize: 16, color: '#FFFFFF' },
});
