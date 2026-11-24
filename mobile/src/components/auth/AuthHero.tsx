import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authHeroImage, spekviaWordmark } from '../../assets/images';
import { getLocale, LOCALE_META, t } from '../../i18n';
import { fonts } from '../../theme/tokens';
import { LanguagePickerModal } from '../LanguagePickerModal';

/** The scene picture is 1120 x 1400; the street ends at ~72 % of its height, below that it fades to cream. */
const IMAGE_RATIO = 1400 / 1120;
export const HERO_SCENE_END = 0.72;

type Props = {
  /** Screen width. */
  width: number;
  /** How much wider than the screen the picture is drawn (1 = edge to edge; larger crops the sides). */
  zoom?: number;
  /** Mivo's speech bubble and where its left/top corner sits, as fractions of the screen width. */
  bubble: string;
  bubbleAt: { x: number; y: number };
  onBack?: () => void;
};

/** Height of the drawn picture for a width and zoom (the hero's own height). */
export function heroHeight(width: number, zoom = 1) {
  return width * zoom * IMAGE_RATIO;
}

/**
 * The top of the welcome / sign-in / sign-up screens: the café scene with Mivo, the wordmark and the language pill
 * over its calm sky, and Mivo's speech bubble (text, so it follows the app language) popping in beside him.
 */
export function AuthHero({ width, zoom = 1, bubble, bubbleAt, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [langOpen, setLangOpen] = useState(false);
  const pop = useRef(new Animated.Value(0)).current;
  const h = heroHeight(width, zoom);

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, delay: 350, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [pop]);

  return (
    <View style={{ width, height: h }}>
      <Image
        source={authHeroImage}
        style={{ position: 'absolute', top: 0, left: -((zoom - 1) * width) / 2, width: width * zoom, height: h }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brand}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.back} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Geri")}>
              <Ionicons name="chevron-back" size={20} color="#111111" />
            </Pressable>
          ) : null}
          <Image source={spekviaWordmark} style={styles.wordmark} resizeMode="contain" accessibilityLabel="Spekvia" />
        </View>
        <Pressable onPress={() => setLangOpen(true)} style={styles.lang} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Dil Seç")}>
          <Text style={styles.langText}>
            {LOCALE_META[getLocale()].flag} {getLocale().toUpperCase()}
          </Text>
        </Pressable>
      </View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubble,
          { left: width * bubbleAt.x, top: width * bubbleAt.y, maxWidth: width * (0.96 - bubbleAt.x) },
          { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
        ]}
      >
        <Text style={styles.bubbleText} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {bubble}
        </Text>
      </Animated.View>

      <LanguagePickerModal visible={langOpen} onClose={() => setLangOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: { width: 110, height: 30 },
  lang: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.08)',
    justifyContent: 'center',
  },
  langText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#111111' },
  bubble: {
    position: 'absolute',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    borderBottomLeftRadius: 5,
    backgroundColor: '#FFFFFF',
    shadowColor: '#5B3FD0',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  bubbleText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#111111' },
});
