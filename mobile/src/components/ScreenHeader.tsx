import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../i18n';
import { colors, fonts, spacing } from '../theme/tokens';

type Props = {
  title: string;
  subtitle?: string;
  /** Başlığın yanında duran 3D ikon (Kütüphane, Klasörler, Sandık). */
  icon: ImageSourcePropType;
  onBack: () => void;
  right?: ReactNode;
};

/** Kelime ekranlarının ortak başlığı: geri düğmesi, 3D ikon, başlık ve alt başlık, sağda isteğe bağlı eylem. */
export function ScreenHeader({ title, subtitle, icon, onBack, right }: Props) {
  return (
    <View style={styles.row}>
      <Pressable onPress={onBack} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t("Geri")}>
        <Ionicons name="chevron-back" size={22} color="#111111" />
      </Pressable>
      <Image source={icon} style={styles.icon} resizeMode="contain" />
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.sub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: 10 },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  icon: { width: 44, height: 44 },
  texts: { flex: 1 },
  title: { fontFamily: fonts.headingBold, fontSize: 22, lineHeight: 27, letterSpacing: -0.4, color: '#111111' },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#8A8A90', marginTop: 1 },
});
