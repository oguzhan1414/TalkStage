import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { mivoHomeImages } from '../assets/images';
import { t } from '../i18n';
import { api } from '../lib/api';
import { fonts } from '../theme/tokens';
import { VP } from '../theme/vocabPalette';
import type { ChatMemory, GrammarMistakeOut, VocabCardOut } from '../types/api';

const CATEGORY: Record<string, () => string> = {
  grammar: () => t("Dil bilgisi"),
  vocabulary: () => t("Kelime seçimi"),
  register: () => t("Üslup"),
  spelling: () => t("Yazım"),
  pronunciation: () => t("Telaffuz"),
};

/**
 * "Mivo seni tanıyor": what the learner has built up in the app, in one place, so leaving would mean losing it. All
 * real: the word bank, the chats Mivo remembers and what he remembers about them, finished episodes, and what they
 * are working on (the most frequent kind of note in the mistakes notebook). A tap opens Mivo's memory.
 */
export function MivoKnowsCard({ episodes, onOpen }: { episodes: number; onOpen: () => void }) {
  const { data: memory } = useQuery({ queryKey: ['chat-memory'], queryFn: () => api.get<ChatMemory>('/memory') });
  const { data: cards } = useQuery({ queryKey: ['vocab-cards', 'all'], queryFn: () => api.get<VocabCardOut[]>('/vocab-cards?all=true') });
  const { data: mistakes } = useQuery({ queryKey: ['grammar-mistakes'], queryFn: () => api.get<GrammarMistakeOut[]>('/progress/mistakes') });

  const words = cards?.length ?? 0;
  const chats = memory?.session_count ?? 0;
  const facts = (memory?.facts ?? []).filter(Boolean);
  const counts = new Map<string, number>();
  for (const m of mistakes ?? []) {
    if (m.category && CATEGORY[m.category]) counts.set(m.category, (counts.get(m.category) ?? 0) + 1);
  }
  const focus = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const empty = !words && !chats && !facts.length && !episodes;

  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.99 }] }]} accessibilityRole="button" accessibilityLabel={t("Mivo seni tanıyor")}>
      <View style={styles.head}>
        <Image source={mivoHomeImages.fab} style={styles.face} resizeMode="cover" />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t("Mivo seni tanıyor")}</Text>
          <Text style={styles.sub} numberOfLines={2}>
            {empty ? t("Konuştukça ve öğrendikçe burası dolacak.") : t("Birlikte biriktirdikleriniz, yalnızca sende.")}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={VP.inkSoft} />
      </View>

      <View style={styles.stats}>
        <Num value={words} label={t("Kelime bankası")} color={VP.mintDeep} />
        <Num value={episodes} label={t("Bölüm")} color={VP.skyDeep} />
        <Num value={chats} label={t("Sohbet")} color={VP.coralDeep} />
      </View>

      {facts.length ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t("Senin hakkında hatırladıkları")}</Text>
          <View style={styles.chips}>
            {facts.slice(0, 3).map((fact, i) => (
              <View key={i} style={styles.chip}>
                <Text style={styles.chipText} numberOfLines={1}>
                  {fact}
                </Text>
              </View>
            ))}
            {facts.length > 3 ? (
              <View style={[styles.chip, styles.chipMore]}>
                <Text style={styles.chipText}>+{facts.length - 3}</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {focus.length ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t("Birlikte üzerinde çalıştığınız")}</Text>
          <View style={styles.chips}>
            {focus.map(([cat, n]) => (
              <View key={cat} style={[styles.chip, styles.chipFocus]}>
                <Text style={[styles.chipText, { color: '#9A3412' }]}>
                  {CATEGORY[cat]()} · {t("{{n}} not", { n })}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

function Num({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={styles.num}>
      <Text style={[styles.numValue, { color }]}>{value}</Text>
      <Text style={styles.numLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 16, gap: 14, backgroundColor: VP.card, borderWidth: 1, borderColor: VP.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  face: { width: 48, height: 48, borderRadius: 24, backgroundColor: VP.floor },
  title: { fontFamily: fonts.headingBold, fontSize: 17, color: VP.ink },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 17, color: VP.inkSoft, marginTop: 1 },
  stats: { flexDirection: 'row', gap: 8 },
  num: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: VP.floor, gap: 2 },
  numValue: { fontFamily: fonts.headingBold, fontSize: 22 },
  numLabel: { fontFamily: fonts.headingSemiBold, fontSize: 11.5, color: VP.inkSoft },
  block: { gap: 8 },
  blockTitle: { fontFamily: fonts.headingSemiBold, fontSize: 11.5, letterSpacing: 0.8, color: VP.inkSoft, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: VP.floor, borderWidth: 1, borderColor: VP.line },
  chipMore: { backgroundColor: VP.card },
  chipFocus: { backgroundColor: '#FFF1E6', borderColor: '#FED7AA' },
  chipText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: VP.ink },
});
