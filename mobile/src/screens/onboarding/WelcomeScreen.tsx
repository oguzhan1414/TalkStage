import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/Button';
import { LanguagePickerModal } from '../../components/LanguagePickerModal';
import { WelcomeMivo } from '../../components/onboarding/WelcomeMivo';
import { Confetti } from '../../components/path/Confetti';
import { FadeIn } from '../../components/path/anim';
import { colors, fonts, radii, spacing } from '../../theme/tokens';
import type { OnboardingStackScreenProps } from '../../navigation/types';
import { useTrackScreenView } from '../../lib/analytics';
import { getLocale, LOCALE_META, t } from '../../i18n';

const BG = '#E4E8FB';

/**
 * First screen. Mivo greets on a portrait card (WelcomeMivo: wave, "Hey!", a wink, arms open), the title comes in
 * line by line, and the start button rises once he says "Get Started!". Pressing it makes him cheer with confetti,
 * then the chat begins.
 */
export function WelcomeScreen({ navigation }: OnboardingStackScreenProps<'Welcome'>) {
  useTrackScreenView('onboarding_step_viewed', { step: 'welcome' });
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cta = useRef(new Animated.Value(0)).current;
  const cardSize = Math.round(Math.min(width - 96, height * 0.36, 330));

  const showButton = () =>
    Animated.spring(cta, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }).start();

  const start = () => {
    if (leaving) return;
    setLeaving(true);
    setCelebrate(Date.now());
    setTimeout(() => {
      navigation.navigate('Chat');
      setLeaving(false);
    }, 750);
  };

  return (
    <View style={styles.container}>
      {/* soft blobs behind everything */}
      <View style={[styles.blob, { width: width * 0.9, height: width * 0.9, borderRadius: width * 0.45, top: -width * 0.35, right: -width * 0.3, backgroundColor: '#D6CCFB' }]} />
      <View style={[styles.blob, { width: width * 0.7, height: width * 0.7, borderRadius: width * 0.35, bottom: -width * 0.2, left: -width * 0.3, backgroundColor: '#CFEFE5' }]} />

      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable onPress={() => setLanguageModalVisible(true)} style={styles.languageChip} accessibilityRole="button" accessibilityLabel={t("Dil Seç")}>
          <Text style={styles.languageChipText}>
            {LOCALE_META[getLocale()].flag} {LOCALE_META[getLocale()].nativeName}
          </Text>
        </Pressable>
        <LanguagePickerModal visible={languageModalVisible} onClose={() => setLanguageModalVisible(false)} />

        <FadeIn delay={150}>
          <Text style={styles.brand}>Spekvia</Text>
        </FadeIn>
        <FadeIn delay={1500} from={10}>
          <Text style={styles.hello}>{t("Selam, ben Mivo! 👋")}</Text>
        </FadeIn>
        <FadeIn delay={2300} from={10}>
          <Text style={styles.subtitle}>{t("İngilizce konuşmanı birlikte geliştireceğiz.")}</Text>
        </FadeIn>
      </View>

      <View style={styles.stage}>
        <WelcomeMivo size={cardSize} celebrate={celebrate} onReady={showButton} />
      </View>

      <Animated.View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, spacing.md),
            opacity: cta,
            transform: [{ translateY: cta.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { scale: cta.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
          },
        ]}
        pointerEvents="box-none"
      >
        <Button label={t("Başlayalım ➔")} variant="chunky" onPress={start} />
      </Animated.View>

      {celebrate ? <Confetti key={celebrate} count={40} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG, overflow: 'hidden' },
  blob: { position: 'absolute', opacity: 0.55 },
  header: { paddingHorizontal: spacing.lg, alignItems: 'center', paddingBottom: spacing.sm },
  languageChip: { alignSelf: 'flex-end', backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill },
  languageChipText: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: colors.textHeading },
  brand: { fontFamily: fonts.headingBold, fontSize: 42, letterSpacing: -1, color: colors.brand, marginTop: spacing.sm, textAlign: 'center' },
  hello: { fontFamily: fonts.headingBold, fontSize: 25, color: colors.textHeading, marginTop: 4, textAlign: 'center' },
  subtitle: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: colors.textBody, textAlign: 'center', marginTop: 6, maxWidth: 300 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 72 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
});

