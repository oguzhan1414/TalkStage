import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';

import { premiumModuleIcons } from '../assets/images';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { BADGES } from '../constants/badges';
import { useEarnedBadges } from '../hooks/useEarnedBadges';
import { LinearGradient } from 'expo-linear-gradient';
import { SubPageHeader } from '../components/SubPageHeader';
import { fonts, profileLook as L, softCard } from '../theme/tokens';
import type { BadgesScreenProps } from '../navigation/types';
import { MivoLoader } from '../components/MivoLoader';
import { getLocale, t } from '../i18n';

export function BadgesScreen({ navigation }: BadgesScreenProps) {
  const { finishTransition } = useMivoTransition();
  const { earnedBadgeIds, states, isLoading } = useEarnedBadges();

  useEffect(() => {
    if (!isLoading) finishTransition();
  }, [finishTransition, isLoading]);

  return (
    <SafeAreaView style={styles.container}>
      <SubPageHeader title={t("Rozetlerim")} onBack={() => navigation.goBack()} />

      {isLoading ? (
        <MivoLoader size={110} label={t("Rozetlerin yükleniyor…")} style={styles.loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <LinearGradient colors={['#FFF4D6', '#FFE3A3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.progressHero}>
            <Image source={premiumModuleIcons.achievements} style={styles.heroImage} resizeMode="contain" />
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>{t("ROZET KOLEKSİYONU")}</Text>
              <Text style={styles.heroTitle}>{t("{{size}} başarı tamamlandı", { size: earnedBadgeIds.size })}</Text>
              <Text style={styles.heroSubtitle}>{t("Konuşma, süreklilik ve kelime gelişimin tek yerde.")}</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${(earnedBadgeIds.size / BADGES.length) * 100}%` }]} />
              </View>
            </View>
          </LinearGradient>
          <Text style={styles.sectionTitle}>{t("Tüm başarılar")}</Text>
          <View style={styles.grid}>
            {BADGES.map((badge) => {
              const earned = earnedBadgeIds.has(badge.id);
              const state = states.get(badge.id);
              const pct = state ? Math.min(100, Math.round((state.current / Math.max(1, state.target)) * 100)) : 0;
              return (
                <View key={badge.id} style={styles.card}>
                  <View style={[styles.badgeMedallion, earned && styles.badgeMedallionEarned]}>
                    <Image
                      source={badge.image}
                      style={[styles.badgeImage, !earned && styles.badgeImageLocked]}
                      resizeMode="contain"
                    />
                    {badge.id.startsWith('level_') ? (
                      <View style={[styles.levelTag, !earned && { opacity: 0.6 }]}>
                        <Text style={styles.levelTagText}>{badge.id.slice(6).toUpperCase()}</Text>
                      </View>
                    ) : null}
                    {!earned && <View style={styles.lockDot}><Ionicons name="lock-closed" size={12} color={L.ink} /></View>}
                  </View>
                  <Text style={[styles.badgeTitle, !earned && styles.badgeTitleLocked]}>{badge.title}</Text>
                  <Text style={styles.badgeCriteria}>{badge.criteriaText}</Text>
                  {earned && state?.earned_at ? (
                    <Text style={styles.badgeDate}>{new Date(state.earned_at).toLocaleDateString(getLocale())}</Text>
                  ) : state && state.target > 1 ? (
                    <View style={styles.badgeProgress}>
                      <View style={styles.badgeProgressTrack}>
                        <View style={[styles.badgeProgressFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.badgeProgressText}>{state.current}/{state.target}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: L.floor },
  loading: { marginTop: 40 },
  content: { paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  progressHero: { flexDirection: 'row', alignItems: 'center', borderRadius: 26, padding: 16, overflow: 'hidden' },
  heroImage: { width: 88, height: 88, marginRight: 12 },
  heroCopy: { flex: 1 },
  heroEyebrow: { fontFamily: fonts.headingBold, fontSize: 10.5, letterSpacing: 1.3, color: '#8A5A00' },
  heroTitle: { fontFamily: fonts.headingBold, fontSize: 19, letterSpacing: -0.3, color: L.ink, marginTop: 4 },
  heroSubtitle: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: '#6B5A3A', marginTop: 3 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.7)', overflow: 'hidden', marginTop: 12 },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: L.ink },
  sectionTitle: { fontFamily: fonts.headingBold, fontSize: 17, color: L.ink, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  card: { ...softCard, width: '48.5%', borderRadius: 22, padding: 14, alignItems: 'center', gap: 3 },
  badgeMedallion: { width: 78, height: 78, borderRadius: 39, backgroundColor: L.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  badgeMedallionEarned: { backgroundColor: L.gold[0] },
  badgeImage: { width: 66, height: 66 },
  levelTag: { position: 'absolute', left: -4, bottom: -2, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: L.ink, borderWidth: 2, borderColor: '#FFFFFF' },
  levelTagText: { fontFamily: fonts.headingBold, fontSize: 11, color: '#FFFFFF', letterSpacing: 0.4 },
  badgeImageLocked: { opacity: 0.35 },
  lockDot: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  badgeTitle: { fontFamily: fonts.headingBold, fontSize: 14.5, color: L.ink, textAlign: 'center' },
  badgeTitleLocked: { color: L.muted },
  badgeCriteria: { fontFamily: fonts.bodyRegular, fontSize: 12, lineHeight: 16, color: L.muted, textAlign: 'center' },
  badgeDate: { fontFamily: fonts.headingSemiBold, fontSize: 11, color: L.mint[1], marginTop: 4 },
  badgeProgress: { width: '100%', marginTop: 6, gap: 3, alignItems: 'center' },
  badgeProgressTrack: { width: '86%', height: 6, borderRadius: 3, backgroundColor: L.soft, overflow: 'hidden' },
  badgeProgressFill: { height: '100%', borderRadius: 3, backgroundColor: L.lav[1] },
  badgeProgressText: { fontFamily: fonts.headingSemiBold, fontSize: 11, color: L.muted },
});
