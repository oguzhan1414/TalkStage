import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleSignInButton } from '../../components/AppleSignInButton';
import { AuthHero, HERO_SCENE_END, heroHeight } from '../../components/auth/AuthHero';
import { AUTH_CREAM } from '../../components/auth/AuthShell';
import { BouncyPressable } from '../../components/BouncyPressable';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { LegalConsentNote } from '../../components/LegalConsentNote';
import type { AuthStackScreenProps } from '../../navigation/types';
import { fonts } from '../../theme/tokens';
import { t } from '../../i18n';

const ZOOM = 1.23;

/**
 * The first screen of a signed-out app: the café scene large, a short promise, and three ways in (Apple on iOS,
 * Google, e-mail). E-mail leads to sign-up; "Giriş yap" under the buttons leads to the e-mail sign-in form.
 */
export function AuthWelcomeScreen({ navigation }: AuthStackScreenProps<'AuthWelcome'>) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState<string | null>(null);
  const h = heroHeight(width, ZOOM);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.grow, { paddingBottom: 20 + insets.bottom }]} showsVerticalScrollIndicator={false} bounces={false}>
        <AuthHero width={width} zoom={ZOOM} bubble="Hi! Ready to talk?" bubbleAt={{ x: 0.5, y: 0.3 }} />

        <View style={[styles.body, { marginTop: h * (HERO_SCENE_END + 0.04) - h }]}>
          <Text style={styles.title} maxFontSizeMultiplier={1.15}>
            {t("İngilizceyi konuşarak öğren,")} <Text style={styles.accent}>{t("Bristol'de.")}</Text>
          </Text>
          <Text style={styles.sub} maxFontSizeMultiplier={1.2}>
            {t("Mivo ve arkadaşları seni bekliyor.")}
          </Text>

          <View style={styles.buttons}>
            <AppleSignInButton onError={setError} />
            <GoogleSignInButton onError={setError} />
            <BouncyPressable onPress={() => navigation.navigate('SignUp')} style={styles.mail} accessibilityRole="button" hapticType="light">
              <Ionicons name="mail" size={20} color="#7A5AF0" />
              <Text style={styles.mailText} maxFontSizeMultiplier={1.2}>
                {t("E-posta ile devam et")}
              </Text>
            </BouncyPressable>
          </View>

          {error ? (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={18} color="#EF4444" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <BouncyPressable onPress={() => navigation.navigate('SignIn')} style={styles.switchRow} hapticType="light" scaleTo={0.96}>
            <Text style={styles.switchText}>
              {t("Zaten hesabın var mı?")} <Text style={styles.switchLink}>{t("Giriş yap")}</Text>
            </Text>
          </BouncyPressable>

          <LegalConsentNote />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AUTH_CREAM },
  grow: { flexGrow: 1 },
  body: { paddingHorizontal: 24 },
  title: { fontFamily: fonts.headingBold, fontSize: 29, lineHeight: 35, letterSpacing: -0.8, color: '#111111', textAlign: 'center' },
  accent: { color: '#E8603F' },
  sub: { fontFamily: fonts.bodyRegular, fontSize: 14.5, color: '#6B6B72', textAlign: 'center', marginTop: 6 },
  buttons: { gap: 12, marginTop: 22 },
  mail: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFEAFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  mailText: { fontFamily: fonts.headingBold, fontSize: 15.5, color: '#4B32B8' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#DC2626' },
  switchRow: { alignItems: 'center', paddingVertical: 6, marginTop: 14 },
  switchText: { fontFamily: fonts.bodyRegular, fontSize: 14, color: '#6B6B72' },
  switchLink: { fontFamily: fonts.headingBold, color: '#111111' },
});
