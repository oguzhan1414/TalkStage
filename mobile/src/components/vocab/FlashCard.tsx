import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import { wordImage } from '../../assets/wordImages';
import { t } from '../../i18n';
import { fonts } from '../../theme/tokens';
import type { VocabCardOut, VocabGrade } from '../../types/api';

const SWIPE = 90;
const OFF = 460;
const INK = '#111111';
const MINT = '#3FB67A';
const MINT_TINT = '#DDF4E7';
const MINT_DEEP = '#1F8A57';

const POS: Record<string, () => string> = {
  noun: () => t("isim"),
  verb: () => t("fiil"),
  adjective: () => t("sıfat"),
  adverb: () => t("zarf"),
  phrase: () => t("kalıp"),
};

export type FlashCardHandle = { flyOut: (grade: VocabGrade) => void };

/**
 * One word as a big card. Front: its picture (when the word has one), the word, its kind and level, where it came
 * from, and a big listen button. Back: the word small on top, its meaning big, and the sentence it was met in. Swipe
 * right = "Bildim" (good), left = "Tekrar" (again); "Kolay" only from its button so a swipe never opens a long gap.
 */
export const FlashCard = forwardRef<FlashCardHandle, {
  card: VocabCardOut;
  flipped: boolean;
  onFlip: () => void;
  onGrade: (grade: VocabGrade) => void;
  onListen: (text: string) => void;
  listening: boolean;
}>(function FlashCard({ card, flipped, onFlip, onGrade, onListen, listening }, ref) {
  const pan = useRef(new Animated.ValueXY()).current;
  const onGradeRef = useRef(onGrade);
  onGradeRef.current = onGrade;

  const flyOut = (grade: VocabGrade) => {
    const dir = grade === 'again' ? -1 : 1;
    Animated.timing(pan, { toValue: { x: dir * OFF, y: 0 }, duration: 220, useNativeDriver: false }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      onGradeRef.current(grade);
    });
  };
  useImperativeHandle(ref, () => ({ flyOut }));

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE) flyOut('good');
        else if (g.dx < -SWIPE) flyOut('again');
        else Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 5, useNativeDriver: false }).start();
      },
    })
  ).current;

  const rotate = pan.x.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-10deg', '0deg', '10deg'] });
  const yes = pan.x.interpolate({ inputRange: [20, 100], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pan.x.interpolate({ inputRange: [-100, -20], outputRange: [1, 0], extrapolate: 'clamp' });

  const art = wordImage(card.term);
  const kind = [card.part_of_speech ? POS[card.part_of_speech.toLowerCase()]?.() : null, card.cefr_level].filter(Boolean).join(' · ');

  return (
    <View style={styles.wrap}>
      {/* A second card peeking out behind: it reads as a deck */}
      <View style={styles.behind} />
      <Animated.View {...responder.panHandlers} style={[styles.card, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}>
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampYes, { opacity: yes }]}>
          <Text style={[styles.stampText, { color: MINT_DEEP }]}>{t("BİLDİM ✓")}</Text>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampNo, { opacity: no }]}>
          <Text style={[styles.stampText, { color: '#B4402E' }]}>{t("TEKRAR ↺")}</Text>
        </Animated.View>

        <Pressable style={styles.inner} onPress={onFlip} accessibilityRole="button" accessibilityLabel={flipped ? card.term : t("Anlamını gör")}>
          {card.source_label ? (
            <View style={styles.source}>
              <Text style={styles.sourceText} numberOfLines={1}>
                {card.source_label}
              </Text>
            </View>
          ) : null}

          {!flipped ? (
            <View style={styles.front}>
              {art ? (
                <View style={styles.artBox}>
                  <Image source={art} style={styles.art} resizeMode="contain" />
                </View>
              ) : null}
              <Text style={[styles.term, !art && { fontSize: 46, lineHeight: 52 }]} adjustsFontSizeToFit minimumFontScale={0.5} numberOfLines={card.term.trim().includes(' ') ? 2 : 1}>
                {card.term}
              </Text>
              {kind ? <Text style={styles.kind}>{kind}</Text> : null}
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onListen(card.term);
                }}
                hitSlop={10}
                style={({ pressed }) => [styles.listen, listening && { backgroundColor: MINT }, pressed && { transform: [{ scale: 0.95 }] }]}
                accessibilityRole="button"
                accessibilityLabel={t("Dinle")}
              >
                <Ionicons name={listening ? 'stop' : 'volume-high'} size={26} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.back}>
              <View style={styles.backHead}>
                {art ? (
                  <View style={styles.artSmall}>
                    <Image source={art} style={styles.artSmallImg} resizeMode="contain" />
                  </View>
                ) : null}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.backTerm} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                    {card.term}
                  </Text>
                  {kind ? <Text style={styles.kind}>{kind}</Text> : null}
                </View>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    onListen(card.term);
                  }}
                  hitSlop={8}
                  style={styles.listenSmall}
                  accessibilityRole="button"
                  accessibilityLabel={t("Dinle")}
                >
                  <Ionicons name={listening ? 'stop' : 'volume-medium'} size={18} color={INK} />
                </Pressable>
              </View>
              <View style={styles.rule} />
              <Text style={styles.label}>{t("Anlamı")}</Text>
              <Text style={styles.meaning}>{card.translation || t("Anlam eklenmemiş")}</Text>
              {card.example_sentence ? (
                <>
                  <Text style={[styles.label, { color: '#8A8A90', marginTop: 8 }]}>{t("Geçtiği cümle")}</Text>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onListen(card.example_sentence!);
                    }}
                    style={styles.example}
                    accessibilityRole="button"
                  >
                    <Text style={styles.exampleText}>{card.example_sentence}</Text>
                    <Ionicons name="volume-medium-outline" size={18} color={INK} />
                  </Pressable>
                </>
              ) : null}
            </View>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 4 },
  behind: { position: 'absolute', left: 14, right: 14, top: 8, bottom: -6, borderRadius: 32, backgroundColor: '#FFFFFF', transform: [{ rotate: '-2.5deg' }], opacity: 0.8 },
  card: {
    flex: 1,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 6,
  },
  inner: { flex: 1, padding: 22, gap: 12 },
  stamp: { position: 'absolute', top: 30, zIndex: 9, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, borderWidth: 2.5 },
  stampYes: { right: 18, borderColor: MINT, backgroundColor: MINT_TINT, transform: [{ rotate: '10deg' }] },
  stampNo: { left: 18, borderColor: '#F2AC9F', backgroundColor: '#FFE0DA', transform: [{ rotate: '-10deg' }] },
  stampText: { fontFamily: fonts.headingBold, fontSize: 15 },
  source: { alignSelf: 'flex-start', maxWidth: '100%', height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: '#FFE8D6', justifyContent: 'center' },
  sourceText: { fontFamily: fonts.headingSemiBold, fontSize: 11.5, color: '#A2462A' },
  front: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  artBox: { width: 200, height: 200, borderRadius: 40, backgroundColor: '#FFF4D6', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  art: { width: 172, height: 172 },
  term: { fontFamily: fonts.headingBold, fontSize: 40, lineHeight: 46, letterSpacing: -1, color: INK, textAlign: 'center' },
  kind: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#8A8A90' },
  listen: { marginTop: 14, width: 64, height: 64, borderRadius: 32, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' },
  back: { flex: 1, gap: 10 },
  backHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  artSmall: { width: 80, height: 80, borderRadius: 22, backgroundColor: '#FFF4D6', alignItems: 'center', justifyContent: 'center' },
  artSmallImg: { width: 68, height: 68 },
  backTerm: { fontFamily: fonts.headingBold, fontSize: 30, letterSpacing: -0.6, color: INK },
  listenSmall: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F5F5F7', alignItems: 'center', justifyContent: 'center' },
  rule: { height: 1, backgroundColor: '#EFEFF1', marginVertical: 4 },
  label: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1.2, color: MINT_DEEP, textTransform: 'uppercase' },
  meaning: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 32, color: INK },
  example: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 18, backgroundColor: '#F7F7F9' },
  exampleText: { flex: 1, fontFamily: fonts.headingSemiBold, fontSize: 16, lineHeight: 22, color: INK },
});
