import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../i18n';
import { fonts } from '../../theme/tokens';
import { AppleSignInButton } from '../AppleSignInButton';
import { BouncyPressable } from '../BouncyPressable';
import { GoogleSignInButton } from '../GoogleSignInButton';
import { KeyboardScroll } from '../KeyboardSafe';
import { AuthHero, HERO_SCENE_END, heroHeight } from './AuthHero';

export const AUTH_CREAM = '#FFFCF7';

type Props = {
  title: string;
  subtitle?: string;
  /** Mivo's line in the speech bubble. */
  bubble: string;
  onBack?: () => void;
  children: ReactNode;
};

/**
 * Shared frame of the sign-in and sign-up screens: the café scene edge to edge at the top, and a white sheet with
 * rounded corners rising from where the street ends, holding the title and the form. The whole page scrolls, and a
 * focused field glides above the keyboard.
 */
export function AuthShell({ title, subtitle, bubble, onBack, children }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const h = heroHeight(width);
  const sheetTop = h * HERO_SCENE_END;

  return (
    <View style={styles.root}>
      <KeyboardScroll
        style={styles.flex}
        contentContainerStyle={styles.grow}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={90}
      >
        <AuthHero width={width} bubble={bubble} bubbleAt={{ x: 0.55, y: 0.27 }} onBack={onBack} />
        <View style={[styles.sheet, { marginTop: sheetTop - h, paddingBottom: 24 + insets.bottom }]}>
          <View style={styles.handle} />
          <Text style={styles.title} maxFontSizeMultiplier={1.2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} maxFontSizeMultiplier={1.2}>
              {subtitle}
            </Text>
          ) : null}
          <View style={styles.body}>{children}</View>
        </View>
      </KeyboardScroll>
    </View>
  );
}

/** Apple (iOS only, renders nothing elsewhere) and Google, one under the other. */
export function AuthSocials({ onError }: { onError: (message: string) => void }) {
  return (
    <View style={styles.socials}>
      <AppleSignInButton onError={onError} />
      <GoogleSignInButton onError={onError} />
    </View>
  );
}

export function AuthDivider() {
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>{t("veya e-posta ile")}</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

/** The black pill at the bottom of the form, with an arrow. */
export function AuthPrimaryButton({ label, onPress, loading, disabled, arrow = true }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean; arrow?: boolean }) {
  const off = disabled || loading;
  return (
    <BouncyPressable
      onPress={onPress}
      disabled={off}
      hapticType="medium"
      style={[styles.primary, disabled && !loading && styles.primaryOff]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.primaryText} maxFontSizeMultiplier={1.2}>
          {arrow ? `${label}  →` : label}
        </Text>
      )}
    </BouncyPressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AUTH_CREAM },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 12,
    shadowColor: '#E8833F',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -10 },
    elevation: 8,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#E6E3EC', marginBottom: 12 },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.8, color: '#111111' },
  subtitle: { fontFamily: fonts.bodyRegular, fontSize: 14.5, lineHeight: 20, color: '#6B6B72', marginTop: 2 },
  body: { gap: 12, marginTop: 14 },
  socials: { gap: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#EEEDF2' },
  dividerText: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#A0A0A8' },
  primary: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111111',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  primaryOff: { backgroundColor: '#B9B7BF', shadowOpacity: 0, elevation: 0 },
  primaryText: { fontFamily: fonts.headingBold, fontSize: 16.5, color: '#FFFFFF' },
});
