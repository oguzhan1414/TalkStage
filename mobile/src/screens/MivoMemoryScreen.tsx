import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { mivoImages } from '../assets/images';
import { MivoLoader } from '../components/MivoLoader';
import { Toast } from '../components/Toast';
import { t } from '../i18n';
import { api } from '../lib/api';
import type { MivoMemoryScreenProps } from '../navigation/types';
import { SubPageHeader } from '../components/SubPageHeader';
import { fonts, profileLook as L, softCard } from '../theme/tokens';
import type { ChatMemory } from '../types/api';

/** "Mivo'nun Hatırladıkları" — serbest sohbetlerden çıkarılan özet, konular ve kişisel
 * detaylar. Kullanıcı yanlış maddeyi çıkarabilir veya hepsini silebilir. */
export function MivoMemoryScreen({ navigation }: MivoMemoryScreenProps) {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<string | null>(null);

  const { data: memory, isLoading } = useQuery({
    queryKey: ['chat-memory'],
    queryFn: () => api.get<ChatMemory>('/memory'),
  });

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 1600);
  };

  const factsMutation = useMutation({
    mutationFn: (facts: string[]) => api.patch<ChatMemory>('/memory/facts', { facts }),
    onSuccess: (updated) => queryClient.setQueryData(['chat-memory'], updated),
    onError: () => showToast(t("İşlem başarısız oldu")),
  });

  const clearMutation = useMutation({
    mutationFn: () => api.delete('/memory'),
    onSuccess: () => {
      queryClient.setQueryData(['chat-memory'], {
        summary: '',
        topics: [],
        facts: [],
        session_count: 0,
        last_session_at: null,
      } satisfies ChatMemory);
      showToast(t("Mivo her şeyi unuttu"));
    },
    onError: () => showToast(t("İşlem başarısız oldu")),
  });

  const confirmClear = () => {
    Alert.alert(
      t("Hepsini unut?"),
      t("Mivo bu sohbetlerden öğrendiği her şeyi unutacak. Bu geri alınamaz."),
      [
        { text: t("Vazgeç"), style: 'cancel' },
        { text: t("Unut"), style: 'destructive', onPress: () => clearMutation.mutate() },
      ]
    );
  };

  const hasMemory = Boolean(memory && (memory.summary || memory.topics.length || memory.facts.length));

  return (
    <SafeAreaView style={styles.container}>
      <SubPageHeader title={t("Mivo'nun Hatırladıkları")} onBack={() => navigation.goBack()} />

      {isLoading ? (
        <View style={styles.center}>
          <MivoLoader />
        </View>
      ) : !hasMemory ? (
        <View style={styles.center}>
          <Image source={mivoImages.idle} style={styles.emptyImage} resizeMode="contain" />
          <Text style={styles.emptyTitle}>{t("Henüz bir şey hatırlamıyorum")}</Text>
          <Text style={styles.emptyText}>
            {t("Mivo ile serbest sohbet ettikçe konuştuklarımızı burada göreceksin.")}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {memory!.summary ? (
            <View style={styles.card}>
              <CardHead icon="sparkles" pal={L.peach} label={t("Genel olarak")} />
              <Text style={styles.summary}>{memory!.summary}</Text>
            </View>
          ) : null}

          {memory!.topics.length > 0 ? (
            <View style={styles.card}>
              <CardHead icon="chatbubbles" pal={L.lav} label={t("Konuştuğumuz konular")} />
              <View style={styles.chipRow}>
                {memory!.topics.map((topic, i) => (
                  <View key={`${topic.topic}-${i}`} style={styles.chip}>
                    <Text style={styles.chipText}>{topic.topic}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {memory!.facts.length > 0 ? (
            <View style={styles.card}>
              <CardHead icon="heart" pal={L.mint} label={t("Senin hakkında bildiklerim")} />
              {memory!.facts.map((fact, i) => (
                <View key={`${fact}-${i}`} style={styles.factRow}>
                  <Text style={styles.factText}>{fact}</Text>
                  <Pressable
                    hitSlop={10}
                    onPress={() => factsMutation.mutate(memory!.facts.filter((_, idx) => idx !== i))}
                    accessibilityLabel={t("Bu bilgiyi sil")}
                  >
                    <Ionicons name="close-circle" size={20} color="#C8C4CC" />
                  </Pressable>
                </View>
              ))}
              <Text style={styles.note}>{t("Yanlış bir şey varsa silebilirsin.")}</Text>
            </View>
          ) : null}

          <Pressable onPress={confirmClear} style={styles.clearBtn} disabled={clearMutation.isPending}>
            <Ionicons name="trash-outline" size={16} color={L.coral[1]} />
            <Text style={styles.clearText}>{t("Hepsini unut")}</Text>
          </Pressable>
        </ScrollView>
      )}
      {toast ? <Toast message={toast} /> : null}
    </SafeAreaView>
  );
}

/** A card's head: a small icon on its soft colour and the card's name. */
function CardHead({ icon, pal, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; pal: readonly [string, string]; label: string }) {
  return (
    <View style={styles.cardHead}>
      <View style={[styles.cardIcon, { backgroundColor: pal[0] }]}>
        <Ionicons name={icon} size={17} color={pal[1]} />
      </View>
      <Text style={styles.cardLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: L.floor },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  emptyImage: { width: 130, height: 130 },
  emptyTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: L.ink, textAlign: 'center' },
  emptyText: { fontFamily: fonts.bodyRegular, fontSize: 14, lineHeight: 20, color: L.body, textAlign: 'center' },
  content: { paddingHorizontal: 16, gap: 14, paddingBottom: 40 },
  card: { ...softCard, padding: 16, gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardLabel: { fontFamily: fonts.headingBold, fontSize: 15, color: L.ink },
  summary: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 15 * 1.55, color: L.body },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: L.lav[0], borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: fonts.headingSemiBold, fontSize: 13, color: '#4B32B8' },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: L.line },
  factText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: L.ink },
  note: { fontFamily: fonts.bodyRegular, fontSize: 12, color: L.muted },
  clearBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 },
  clearText: { fontFamily: fonts.headingSemiBold, fontSize: 14, color: L.coral[1] },
});
