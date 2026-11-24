import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthField, FIELD_TINTS } from '../../components/auth/AuthField';
import { AuthDivider, AuthPrimaryButton, AuthShell, AuthSocials } from '../../components/auth/AuthShell';
import { BouncyPressable } from '../../components/BouncyPressable';
import { LegalConsentNote } from '../../components/LegalConsentNote';
import { friendlyAuthError, looksLikeEmail } from '../../lib/authErrors';
import { supabase } from '../../lib/supabase';
import type { AuthStackScreenProps } from '../../navigation/types';
import { fonts } from '../../theme/tokens';
import { t } from '../../i18n';

export function SignInScreen({ navigation }: AuthStackScreenProps<'SignIn'>) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  const canSubmit = looksLikeEmail(email) && password.length > 0;

  const handleSignIn = async () => {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) setError(friendlyAuthError(signInError.message, t("Giriş yapılamadı. Lütfen tekrar dene.")));
    } catch {
      setError(t("Giriş yapılamadı. İnternet bağlantını kontrol edip tekrar dene."));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const onChange = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (error) setError(null);
  };

  return (
    <AuthShell title={t("Tekrar hoş geldin")} bubble={t("Seni özledim! ☕")} onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AuthWelcome'))}>
      <AuthSocials onError={setError} />
      <AuthDivider />

      <AuthField
        icon="mail"
        tint={FIELD_TINTS.lav}
        label={t("E-posta")}
        value={email}
        onChangeText={onChange(setEmail)}
        placeholder={t("ornek@mail.com")}
        keyboardType="email-address"
        autoComplete="email"
        returnKeyType="next"
      />
      <AuthField
        icon="lock-closed"
        tint={FIELD_TINTS.peach}
        label={t("Şifre")}
        value={password}
        onChangeText={onChange(setPassword)}
        secure
        autoComplete="password"
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
      />

      {error ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={18} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <AuthPrimaryButton label={t("Giriş yap")} loading={loading} disabled={!canSubmit} onPress={handleSignIn} />

      <LegalConsentNote />

      <BouncyPressable onPress={() => navigation.navigate('SignUp')} style={styles.switchRow} hapticType="light" scaleTo={0.96}>
        <Text style={styles.switchText}>
          {t("Hesabın yok mu?")} <Text style={styles.switchLink}>{t("Kayıt ol")}</Text>
        </Text>
      </BouncyPressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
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
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#DC2626' },
  switchRow: { alignItems: 'center', paddingVertical: 4 },
  switchText: { fontFamily: fonts.bodyRegular, fontSize: 14, color: '#6B6B72' },
  switchLink: { fontFamily: fonts.headingBold, color: '#111111' },
});
