import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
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

const MIN_PASSWORD = 6;
const RESEND_SECONDS = 45;

/** Four-step strength read from length and the mix of cases, digits and symbols; under the minimum it stays red. */
function passwordStrength(pw: string): { bars: number; color: string; label: string } {
  if (pw.length < MIN_PASSWORD) return { bars: 1, color: '#E5484D', label: t("En az 6 karakter") };
  let score = 1;
  if (pw.length >= 10) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pw)) score += 0.5;
  if (score < 2) return { bars: 2, color: '#E8833F', label: t("Fena değil, biraz uzatabilirsin") };
  if (score < 3) return { bars: 3, color: '#2FA568', label: t("Güçlü şifre") };
  return { bars: 4, color: '#2FA568', label: t("Çok güçlü şifre") };
}

export function SignUpScreen({ navigation }: AuthStackScreenProps<'SignUp'>) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);
  const submitting = useRef(false);

  const passwordOk = password.length >= MIN_PASSWORD;
  const strength = passwordStrength(password);
  const canSubmit = looksLikeEmail(email) && passwordOk;

  // Counts down after a confirmation mail was sent, so "send again" cannot be spammed.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSignUp = async () => {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setError(null);
    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({ email: email.trim(), password });
      if (signUpError) {
        setError(friendlyAuthError(signUpError.message, t("Hesap oluşturulamadı. Lütfen tekrar dene.")));
        return;
      }
      // No session yet + no error means Supabase is waiting on email confirmation.
      if (!data.session) {
        setConfirmationSent(true);
        setCooldown(RESEND_SECONDS);
      }
    } catch {
      setError(t("Hesap oluşturulamadı. İnternet bağlantını kontrol edip tekrar dene."));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setCooldown(RESEND_SECONDS);
    setResent(false);
    try {
      const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
      if (resendError) setError(friendlyAuthError(resendError.message, t("E-posta tekrar gönderilemedi. Biraz sonra tekrar dene.")));
      else setResent(true);
    } catch {
      setError(t("İnternet bağlantını kontrol edip tekrar dene."));
    }
  };

  const onChange = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (error) setError(null);
  };

  if (confirmationSent) {
    return (
      <AuthShell title={t("E-Postanı Kontrol Et ✉️")} bubble={t("Postanı kontrol et! ✉️")}>
        <Text style={styles.confirmText}>
          {t("{{email}} adresine bir onay bağlantısı gönderdik. Bağlantıya tıklayarak Mivo ile sahneye adım atabilirsin.", { email: email.trim() })}
        </Text>
        <Text style={styles.confirmHint}>{t("Gelmediyse gereksiz (spam) klasörüne de bak.")}</Text>
        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#EF4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        <AuthPrimaryButton label={t("Giriş Ekranına Dön")} onPress={() => navigation.navigate('SignIn')} />
        <BouncyPressable onPress={resend} disabled={cooldown > 0} style={styles.resendRow} hapticType="light" scaleTo={0.96}>
          <Text style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}>
            {resent && cooldown > 0
              ? t("Tekrar gönderildi ✓")
              : cooldown > 0
                ? t("Tekrar gönder ({{s}} sn)", { s: cooldown })
                : t("E-posta gelmedi mi? Tekrar gönder")}
          </Text>
        </BouncyPressable>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t("Hesabını oluştur")} subtitle={t("Birkaç saniyede ücretsiz hesabını aç")} bubble={t("Hadi tanışalım!")} onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AuthWelcome'))}>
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
      <View style={styles.passwordBlock}>
        <AuthField
          icon="lock-closed"
          tint={FIELD_TINTS.peach}
          label={t("Şifre")}
          value={password}
          onChangeText={onChange(setPassword)}
          placeholder={t("En az 6 karakter")}
          secure
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={handleSignUp}
        />
        <View style={styles.strength}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.strengthBar, password.length > 0 && i < strength.bars && { backgroundColor: strength.color }]} />
          ))}
        </View>
        <Text style={[styles.ruleText, { color: password ? strength.color : '#A0A0A8' }]}>{password ? strength.label : t("En az 6 karakter")}</Text>
      </View>

      {error ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={18} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <AuthPrimaryButton label={t("Hesabı oluştur")} loading={loading} disabled={!canSubmit} onPress={handleSignUp} />

      <LegalConsentNote />

      <BouncyPressable onPress={() => navigation.navigate('SignIn')} style={styles.switchRow} hapticType="light" scaleTo={0.96}>
        <Text style={styles.switchText}>
          {t("Zaten hesabın var mı?")} <Text style={styles.switchLink}>{t("Giriş yap")}</Text>
        </Text>
      </BouncyPressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  passwordBlock: { gap: 8 },
  strength: { flexDirection: 'row', gap: 6, paddingHorizontal: 2 },
  strengthBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#ECEAF0' },
  ruleText: { fontFamily: fonts.bodyMedium, fontSize: 12.5, paddingLeft: 2 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: '#DC2626' },
  confirmText: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 22, color: '#334155' },
  confirmHint: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 18, color: '#64748B' },
  resendRow: { alignItems: 'center', paddingVertical: 6 },
  resendText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: '#7A5AF0' },
  resendDisabled: { color: '#94A3B8' },
  switchRow: { alignItems: 'center', paddingVertical: 4 },
  switchText: { fontFamily: fonts.bodyRegular, fontSize: 14, color: '#6B6B72' },
  switchLink: { fontFamily: fonts.headingBold, color: '#111111' },
});
