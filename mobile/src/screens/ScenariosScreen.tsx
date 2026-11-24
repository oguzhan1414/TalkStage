import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { resolveSceneTileSource } from '../assets/images';

import { MIVO_STAGE_BG } from '../assets/videos';
import { MivoStage } from '../components/MivoStage';
import { useMivoTransition } from '../components/MivoTransitionOverlay';
import { trackEvent } from '../lib/analytics';
import { isProUser } from '../lib/revenuecat';
import { Toast } from '../components/Toast';
import { SCENARIOS, type ScenarioEntry } from '@talkstage/shared-data/scenariosData';
import { InteractiveVideoScenarioModal } from '../components/InteractiveVideoScenarioModal';
import { CEFR_LEVELS } from '../constants/cefr';
import { SceneTile } from '../components/scenes/SceneTile';
import { api } from '../lib/api';
import { haptics } from '../lib/haptics';
import { logLearningEvent } from '../lib/learningEvents';
import { pullLearningFlags, setLearningFlag } from '../lib/learningFlags';
import {
  SCENE_FLAG_PREFIX,
  SCENE_STAR2_PREFIX,
  SCENE_STAR3_PREFIX,
  levelToFinishFor,
  loadSceneStars,
  type SceneStars,
  sceneAccess,
} from '../lib/sceneProgress';
import type { MainTabScreenProps } from '../navigation/types';
import { colors, fonts, radii, shadow, spacing } from '../theme/tokens';
import type { ProfileOut } from '../types/api';
import { t } from '../i18n';
import { STAGE_COLOR, STAGE_IDS, stageOfLevel, stageTitle } from '../lib/stages';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { CityScroll, type CityScrollHandle } from '../components/konus/CityMap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlaceSheet } from '../components/konus/PlaceSheet';
import { DISTRICTS, type MapPlace } from '../data/konusMap';
import { flatSteps, loc, pathLevel } from '../data/path';
import { usePathLevel } from '../lib/pathLevel';
import { currentStep, isPassed, usePathProgress } from '../lib/pathProgress';
import { mivoVoiceImages } from '../assets/images';

/** Stage the learner has to progress in before a locked scene opens (shown instead of a CEFR level). */
const unlockStage = (sceneLevel: string | null | undefined) => stageTitle(stageOfLevel(levelToFinishFor(sceneLevel)));

export function ScenariosScreen({ navigation, route }: MainTabScreenProps<'Scenarios'>) {
  // Sahneler yalnızca video senaryolarını gösterir; sunucudaki eski "tüm senaryolar" kataloğu bu ekrandan kaldırıldı
  // (sahnelere Bugün yolundan gidiliyor).
  const [searchOpen, setSearchOpen] = useState(false);
  const { width: screenWidth } = useWindowDimensions();
  const [videoSearch, setVideoSearch] = useState<string>('');
  const [selectedVideoScenario, setSelectedVideoScenario] = useState<ScenarioEntry | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // Per-card real load-failure tracking — the cover `source` used to be
  // decided purely by whether `coverImage` was a non-empty string, so a real
  // network/server failure at runtime (not just a missing field) rendered a
  // permanently broken image instead of falling back to a category photo.

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  };

  const { data: profile } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<ProfileOut>('/me'),
  });

  const { data: isPro } = useQuery({ queryKey: ['isProUser'], queryFn: isProUser, staleTime: 60_000 });
  const { transitionTo } = useMivoTransition();
  // What the free plan still allows (the room enforces the same rules); refreshed each time the tab is shown.
  const { data: access, refetch: refetchAccess } = useQuery({
    queryKey: ['voiceAccess'],
    queryFn: () => api.get<{ pro: boolean; quota: boolean; free_chat: boolean; scene: boolean }>('/voice/access'),
    staleTime: 30_000,
  });
  useFocusEffect(
    useCallback(() => {
      void refetchAccess();
    }, [refetchAccess])
  );
  /** The one free Mivo chat is used up: the card offers Pro instead of opening a room that would close at once. */
  const chatTrialUsed = !isPro && access?.free_chat === false;
  const openMivoChat = () => {
    if (chatTrialUsed) {
      trackEvent('paywall_opened', { source: 'konus_chat_trial_used' });
      navigation.navigate('Paywall');
      return;
    }
    // First the learner picks what to talk about ('Ne konuşalım?'), then the room opens on it.
    navigation.navigate('FreeChatSetup');
  };
  const userLevel = (profile?.cefr_level ?? 'A1').toUpperCase();
  const [sceneStars, setSceneStars] = useState<SceneStars>({});
  const starsOf = (id: string) => sceneStars[id] ?? 0;

  // 3D Pixar video scenarios (only those with videoReady: true and actual videoSteps)
  const readyVideoScenarios = useMemo(
    () => SCENARIOS.filter((s) => s.videoSteps && s.videoSteps.length > 0 && s.videoReady),
    []
  );

  // Tamamlanan sahneler (modal `scene_completed_<id>` bayrağını yazar; cihazlar arası senkron)
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      pullLearningFlags().finally(() => {
        loadSceneStars(readyVideoScenarios.map((s) => s.id)).then((stars) => {
          if (!cancelled) setSceneStars(stars);
        });
      });
      return () => {
        cancelled = true;
      };
    }, [readyVideoScenarios])
  );

  // The result screen's "next scene": the next playable scene in the list, preferring one not played yet.
  const nextAfterSelected = useMemo(() => {
    if (!selectedVideoScenario) return null;
    const i = readyVideoScenarios.findIndex((s) => s.id === selectedVideoScenario.id);
    const after = [...readyVideoScenarios.slice(i + 1), ...readyVideoScenarios.slice(0, Math.max(0, i))].filter(
      (s) => sceneAccess(s.level, userLevel) !== 'locked'
    );
    return after.find((s) => starsOf(s.id) === 0) ?? after[0] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVideoScenario, readyVideoScenarios, userLevel, sceneStars]);

  // Soft level lock: tapping a scene two+ levels above the user's level only
  // explains how to unlock it; one level above stays playable ("zor" label).
  const openVideoScene = (sc: ScenarioEntry) => {
    if (sceneAccess(sc.level, userLevel) === 'locked') {
      haptics.selection();
      showToast(t("🔒 {{stage}} aşamasında ilerleyince açılır", { stage: unlockStage(sc.level) }));
      return;
    }
    haptics.success();
    setSelectedVideoScenario(sc);
  };

  // Home's "Günün Sahnesi" card deep-links here with the scene to start.
  const openSceneId = route.params?.openSceneId;
  useEffect(() => {
    if (!openSceneId) return;
    const sc = readyVideoScenarios.find((s) => s.id === openSceneId);
    navigation.setParams({ openSceneId: undefined });
    if (sc && sceneAccess(sc.level, userLevel) !== 'locked') setSelectedVideoScenario(sc);
  }, [openSceneId, readyVideoScenarios, userLevel, navigation]);

  const videoSearchLower = videoSearch.trim().toLowerCase();
  const filteredVideoScenarios = readyVideoScenarios.filter((sc) => {
    if (!videoSearchLower) return true;
    return (
      sc.title.toLowerCase().includes(videoSearchLower) ||
      sc.titleTr.toLowerCase().includes(videoSearchLower) ||
      sc.description.toLowerCase().includes(videoSearchLower) ||
      sc.aiName.toLowerCase().includes(videoSearchLower)
    );
  });

  // ---- The city: one district per stage, each scene a place on its map ----
  const reducedMotion = useReducedMotion();
  const sceneById = useMemo(() => new Map(readyVideoScenarios.map((sc) => [sc.id, sc])), [readyVideoScenarios]);
  const userStage = stageOfLevel(userLevel);
  const userDistrict = Math.max(0, DISTRICTS.findIndex((d) => d.stage === userStage));
  /** The district on screen (the city scrolls down through all of them; the chips follow and jump). */
  const [districtIndex, setDistrictIndex] = useState(userDistrict);
  const cityRef = useRef<CityScrollHandle>(null);
  const insets = useSafeAreaInsets();
  const cityTop = insets.top + 110;
  const startedAt = useRef(false);
  useEffect(() => {
    if (startedAt.current) return;
    startedAt.current = true;
    if (userDistrict > 0) {
      const id = setTimeout(() => cityRef.current?.scrollToDistrict(userDistrict), 350);
      return () => clearTimeout(id);
    }
  }, [userDistrict]);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [placeId, setPlaceId] = useState<string | null>(null);
  const placeScene = placeId ? sceneById.get(placeId) ?? null : null;
  const accessOf = (id: string) => sceneAccess(sceneById.get(id)?.level, userLevel);
  const districtState = (d: (typeof DISTRICTS)[number]) => {
    const ids = d.places.map((p) => p.sceneId).filter((id) => sceneById.has(id));
    const got = ids.reduce((n, id) => n + starsOf(id), 0);
    const fogged = ids.length > 0 && ids.every((id) => accessOf(id) === 'locked');
    return { got, total: ids.length * 3, fogged };
  };
  const openPlace = (place: MapPlace) => {
    if (!sceneById.has(place.sceneId)) return;
    haptics.selection();
    setPlaceId(place.sceneId);
  };

  // ---- Today's talk: Mivo asks about the last story episode the learner read ----
  const { progress: pathProgress } = usePathProgress();
  const [pathLevelId] = usePathLevel();
  const todayTalk = useMemo(() => {
    if (!pathProgress) return null;
    const level = pathLevel(pathLevelId);
    const steps = flatSteps(level);
    const cur = currentStep(level, pathProgress);
    for (let i = cur.index; i >= 0; i -= 1) {
      const st = steps[i].step;
      if (st.kind === 'reading' && (i < cur.index || isPassed(pathProgress, st.id))) {
        return {
          title: loc(st.episode.title),
          focus: { title: loc(st.episode.title), grammar: loc(st.episode.grammar), story: loc(level.story.title), words: st.episode.words.slice(0, 8).map((w) => w.en) },
        };
      }
    }
    return null;
  }, [pathProgress, pathLevelId]);
  const openTodayTalk = () => {
    if (!todayTalk) {
      openMivoChat();
      return;
    }
    if (chatTrialUsed) {
      trackEvent('paywall_opened', { source: 'konus_today_trial_used' });
      navigation.navigate('Paywall');
      return;
    }
    haptics.success();
    trackEvent('mivo_chat_opened', { with_story: true, from: 'konus_today' });
    transitionTo(() => navigation.navigate('FreeChatRoom', { storyFocus: todayTalk.focus }), t("Mivo hazırlanıyor…"));
  };

  return (
    <View style={styles.cityRoot}>
      {view === 'map' ? (
        <CityScroll
          ref={cityRef}
          districts={DISTRICTS}
          coverOf={(id) => {
            const sc = sceneById.get(id);
            return sc ? resolveSceneTileSource(sc) : undefined;
          }}
          starsOf={starsOf}
          accessOf={accessOf}
          foggedOf={(d) => districtState(d).fogged}
          fogNoteOf={(d) => t("{{stage}} aşamasında ilerledikçe sis açılır.", { stage: unlockStage(sceneById.get(d.places[0]?.sceneId ?? '')?.level) })}
          onPlace={openPlace}
          onDistrictInView={setDistrictIndex}
          topInset={cityTop}
          bottomInset={240}
        />
      ) : null}

      <SafeAreaView edges={['top']} style={view === 'map' ? styles.cityHeadWrap : styles.listRoot} pointerEvents="box-none">
        {view === 'map' ? <LinearGradient pointerEvents="none" colors={['rgba(238,241,232,0.97)', 'rgba(238,241,232,0)']} locations={[0.55, 1]} style={styles.cityHeadFade} /> : null}
        <View style={styles.cityHead}>
          <Text style={[styles.title, { flex: 1 }]}>{t("Konuş")}</Text>
          <View style={styles.cityChip}>
            <Ionicons name="flame" size={16} color="#FF385C" />
            <Text style={styles.cityChipText}>{profile?.streak_count ?? 0}</Text>
          </View>
          {isPro === false ? (
            <Pressable
              onPress={() => {
                trackEvent('paywall_opened', { source: 'konus_pro_pill' });
                navigation.navigate('Paywall');
              }}
              accessibilityRole="button"
              accessibilityLabel={t("Spekvia Pro")}
            >
              <LinearGradient colors={['#FFD15C', '#F5A300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cityPro}>
                <Text style={styles.cityProText}>👑 PRO</Text>
              </LinearGradient>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              haptics.selection();
              setView((v) => (v === 'map' ? 'list' : 'map'));
            }}
            style={[styles.cityRound, view === 'list' && { backgroundColor: '#111111' }]}
            accessibilityRole="button"
            accessibilityLabel={view === 'map' ? t("Liste") : t("Harita")}
          >
            <Ionicons name={view === 'map' ? 'list' : 'map-outline'} size={19} color={view === 'list' ? '#FFFFFF' : '#111111'} />
          </Pressable>
        </View>

        {view === 'map' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.districts}>
            {DISTRICTS.map((d, k) => {
              const st = districtState(d);
              const on = k === districtIndex;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => {
                    haptics.selection();
                    setDistrictIndex(k);
                    cityRef.current?.scrollToDistrict(k);
                  }}
                  style={[styles.district, on && styles.districtOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <View style={[styles.districtDot, { backgroundColor: STAGE_COLOR[d.stage] }]} />
                  <Text style={[styles.districtText, on && { color: '#FFFFFF' }]}>{d.title()}</Text>
                  <Text style={[styles.districtSub, on && { color: 'rgba(255,255,255,0.7)' }]}>{st.fogged ? '🔒' : `★ ${st.got}/${st.total}`}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.listSearch}>
              <Ionicons name="search" size={17} color="#9A9AA0" />
              <TextInput
                value={videoSearch}
                onChangeText={setVideoSearch}
                placeholder={t("Yer ya da karakter ara (kafe, Lily…)")}
                placeholderTextColor="#9A9AA0"
                style={styles.listSearchInput}
              />
            </View>
            {DISTRICTS.map((d) => {
              const places = d.places.filter((p) => {
                const sc = sceneById.get(p.sceneId);
                if (!sc) return false;
                if (!videoSearchLower) return true;
                return [sc.titleTr, sc.title, sc.aiName, p.label()].some((x) => x.toLowerCase().includes(videoSearchLower));
              });
              if (!places.length) return null;
              return (
                <View key={d.id} style={styles.listCard}>
                  <Text style={styles.listKicker}>
                    {d.title()} · {stageTitle(d.stage)}
                  </Text>
                  {places.map((p) => {
                    const sc = sceneById.get(p.sceneId)!;
                    const locked = accessOf(p.sceneId) === 'locked';
                    return (
                      <Pressable key={p.sceneId} onPress={() => openPlace(p)} style={({ pressed }) => [styles.listRow, pressed && { opacity: 0.7 }]} accessibilityRole="button">
                        <Image source={resolveSceneTileSource(sc)} style={[styles.listImg, locked && { opacity: 0.5 }]} resizeMode="cover" />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.listTitle, locked && { color: '#8A8A90' }]} numberOfLines={1}>
                            {p.label()} · {sc.titleTr}
                          </Text>
                          <Text style={styles.listSub} numberOfLines={1}>
                            {sc.aiName} · {sc.level}
                          </Text>
                        </View>
                        {locked ? (
                          <Ionicons name="lock-closed" size={16} color="#9A9AA0" />
                        ) : (
                          <Text style={styles.listStars}>
                            {'★'.repeat(starsOf(p.sceneId))}
                            <Text style={{ color: '#D9D9DE' }}>{'★'.repeat(3 - starsOf(p.sceneId))}</Text>
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        )}
      </SafeAreaView>

      {/* Mivo stands at the bottom of the map and asks; his bubble holds the talk and the way to a free chat */}
      {view === 'map' ? (
        <View style={styles.dock} pointerEvents="box-none">
          <Image source={mivoVoiceImages.speak} style={styles.dockMivo} resizeMode="contain" />
          <View style={styles.bubble}>
            <View style={styles.bubbleTail} />
            <Text style={styles.bubbleKicker}>{todayTalk ? t("Bugünün konuşması") : t("Mivo")}</Text>
            <Text style={styles.bubbleText} numberOfLines={2}>
              {chatTrialUsed
                ? t("Benimle konuşmaya devam etmek için Pro'ya geç.")
                : todayTalk
                  ? t("“{{title}}” bölümünü konuşalım mı?", { title: todayTalk.title })
                  : t("Canın ne isterse konuşalım mı?")}
            </Text>
            <View style={styles.bubbleRow}>
              {chatTrialUsed ? (
                <Pressable
                  onPress={() => {
                    trackEvent('paywall_opened', { source: 'konus_mivo_bubble' });
                    navigation.navigate('Paywall');
                  }}
                  style={({ pressed }) => [styles.bubbleGo, pressed && { transform: [{ scale: 0.97 }] }]}
                  accessibilityRole="button"
                >
                  <LinearGradient colors={['#FFD15C', '#F5A300']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bubbleGoGold}>
                    <Text style={[styles.bubbleGoText, { color: '#5A3A00' }]}>👑 {t("Pro ile konuş")}</Text>
                  </LinearGradient>
                </Pressable>
              ) : (
                <>
                  <Pressable onPress={openTodayTalk} style={({ pressed }) => [styles.bubbleGo, styles.bubbleGoInk, pressed && { transform: [{ scale: 0.97 }] }]} accessibilityRole="button">
                    <Ionicons name="mic" size={16} color="#FFFFFF" />
                    <Text style={styles.bubbleGoText}>{t("Konuş")}</Text>
                  </Pressable>
                  {todayTalk ? (
                    <Pressable onPress={openMivoChat} style={({ pressed }) => [styles.bubbleAlt, pressed && { opacity: 0.8 }]} accessibilityRole="button">
                      <Text style={styles.bubbleAltText} numberOfLines={1}>
                        {t("Serbest sohbet")}
                      </Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </View>
      ) : null}

      <PlaceSheet
        scene={placeScene}
        cover={placeScene ? resolveSceneTileSource(placeScene) : undefined}
        stars={placeId ? starsOf(placeId) : 0}
        access={placeId ? accessOf(placeId) : 'open'}
        lockNote={t("🔒 {{stage}} aşamasında ilerleyince açılır", { stage: unlockStage(placeScene?.level) })}
        onClose={() => setPlaceId(null)}
        onEnter={() => {
          const sc = placeScene;
          setPlaceId(null);
          if (sc) openVideoScene(sc);
        }}
      />

      {toast ? <Toast message={toast} /> : null}

      {/* 3D Interactive Video Scenario Modal */}
      <InteractiveVideoScenarioModal
        visible={!!selectedVideoScenario}
        scenario={selectedVideoScenario}
        onClose={() => setSelectedVideoScenario(null)}
        onComplete={(_earnedXp, stars) => {
          if (!selectedVideoScenario) return;
          const id = selectedVideoScenario.id;
          // Best result is kept: 1 = finished, 2 and 3 from how cleanly the lines were said.
          setLearningFlag(`${SCENE_FLAG_PREFIX}${id}`);
          logLearningEvent('scene', id);
          if (stars >= 2) setLearningFlag(`${SCENE_STAR2_PREFIX}${id}`);
          if (stars >= 3) setLearningFlag(`${SCENE_STAR3_PREFIX}${id}`);
          setSceneStars((prev) => ({ ...prev, [id]: Math.max(prev[id] ?? 0, stars) as 1 | 2 | 3 }));
        }}
        onNextScene={nextAfterSelected ? () => setSelectedVideoScenario(nextAfterSelected) : undefined}
      />
    </View>
  );
}

/** Mivo's live tile on the free-chat card. */
const MIVO_TILE = 112;
/** The scene grid: gap between tiles and how many show before "see all" (two rows). */
const TILE_GAP = 10;
const GRID_PREVIEW = 6;

const styles = StyleSheet.create({
  cityRoot: { flex: 1, backgroundColor: '#EEF1E8' },
  cityHeadWrap: { position: 'absolute', left: 0, right: 0, top: 0 },
  cityHeadFade: { position: 'absolute', left: 0, right: 0, top: 0, height: 170 },
  listRoot: { flex: 1, backgroundColor: '#F5F5F7' },
  cityHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingTop: 8 },
  cityChip: { height: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 4 },
  cityChipText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#111111' },
  cityPro: { height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cityProText: { fontFamily: fonts.headingBold, fontSize: 12, color: '#5A3A00' },
  cityRound: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  districts: { gap: 8, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  district: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.94)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  districtOn: { backgroundColor: '#111111' },
  districtDot: { width: 8, height: 8, borderRadius: 4 },
  districtText: { fontFamily: fonts.headingBold, fontSize: 13, color: '#111111' },
  districtSub: { fontFamily: fonts.bodyMedium, fontSize: 11, color: '#6B6B6B' },
  todayWrap: { position: 'absolute', left: 14, right: 14, bottom: 112 },
  dock: { position: 'absolute', left: 8, right: 14, bottom: 106, flexDirection: 'row', alignItems: 'flex-end' },
  dockMivo: { width: 96, height: 108, marginRight: -4 },
  bubble: {
    flex: 1,
    marginBottom: 18,
    padding: 14,
    paddingBottom: 12,
    borderRadius: 24,
    borderBottomLeftRadius: 8,
    backgroundColor: '#FFFFFF',
    gap: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  bubbleTail: { position: 'absolute', left: -6, bottom: 14, width: 14, height: 14, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] },
  bubbleKicker: { fontFamily: fonts.headingSemiBold, fontSize: 10.5, letterSpacing: 1.2, color: '#5B3FD0', textTransform: 'uppercase' },
  bubbleText: { fontFamily: fonts.headingBold, fontSize: 15, lineHeight: 20, color: '#111111' },
  bubbleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  bubbleGo: { borderRadius: 20, overflow: 'hidden' },
  bubbleGoInk: { height: 40, paddingHorizontal: 16, backgroundColor: '#111111', flexDirection: 'row', alignItems: 'center', gap: 6 },
  bubbleGoGold: { height: 40, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  bubbleGoText: { fontFamily: fonts.headingBold, fontSize: 14, color: '#FFFFFF' },
  bubbleAlt: { flexShrink: 1, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#F2EFFF', justifyContent: 'center' },
  bubbleAltText: { fontFamily: fonts.headingBold, fontSize: 13, color: '#5B3FD0' },
  today: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  todayFace: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#ECE7FF' },
  todayKicker: { fontFamily: fonts.headingSemiBold, fontSize: 10.5, letterSpacing: 1.2, color: '#5B3FD0', textTransform: 'uppercase' },
  todayTitle: { fontFamily: fonts.headingBold, fontSize: 15, lineHeight: 19, color: '#111111' },
  todayLink: { fontFamily: fonts.headingSemiBold, fontSize: 12, color: '#6B6B6B', marginTop: 3 },
  todayMic: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 140, gap: 14 },
  listSearch: { height: 46, borderRadius: 23, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  listSearchInput: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: '#111111' },
  listCard: { borderRadius: 24, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 6 },
  listKicker: { fontFamily: fonts.headingSemiBold, fontSize: 11, letterSpacing: 1.2, color: '#8A8A90', textTransform: 'uppercase', paddingTop: 10, paddingBottom: 4 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  listImg: { width: 52, height: 52, borderRadius: 16 },
  listTitle: { fontFamily: fonts.headingBold, fontSize: 14.5, color: '#111111' },
  listSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#6B6B6B' },
  listStars: { fontSize: 12, color: '#F5A300' },
  streakChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 10, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  streakChipText: { fontFamily: fonts.headingBold, fontSize: 15, color: colors.textHeading },
  proPill: { height: 36, paddingHorizontal: 11, borderRadius: 18, justifyContent: 'center', backgroundColor: '#FDE68A', borderWidth: 1.5, borderColor: '#F59E0B' },
  proPillOn: { backgroundColor: '#FFF7D6' },
  proPillText: { fontFamily: fonts.headingBold, fontSize: 12.5, color: '#92400E', letterSpacing: 0.4 },
  mivoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    paddingRight: 14,
    marginBottom: 24,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E7FF',
    ...shadow.sm,
  },
  mivoMicRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  mivoPlan: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#EEF2FF', flexShrink: 1, minWidth: 0 },
  mivoPlanPro: { backgroundColor: '#FEF3C7' },
  mivoPlanText: { fontFamily: fonts.headingBold, fontSize: 12, color: colors.brand },
  mivoTile: { width: MIVO_TILE, height: MIVO_TILE, borderRadius: 20, overflow: 'hidden', backgroundColor: MIVO_STAGE_BG },
  mivoLive: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mivoLiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  mivoLiveText: { fontFamily: fonts.headingBold, fontSize: 12.5, letterSpacing: 0.3, color: '#059669' },
  mivoCardTitle: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 25, color: colors.textHeading },
  mivoCardSub: { fontFamily: fonts.bodyMedium, fontSize: 14.5, lineHeight: 20, color: colors.textBody },
  mivoMicPro: { backgroundColor: '#E09A1F', shadowColor: '#B7791F' },
  mivoMic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.brand,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  scenesHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  scenesHead: { fontFamily: fonts.headingBold, fontSize: 22, color: colors.textHeading },
  scenesSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  sectionDot: { width: 10, height: 10, borderRadius: 5, alignSelf: 'center' },
  sectionCountPill: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 3 },
  cinemaEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cinemaEmptyTitle: {
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: colors.textHeading,
    marginTop: 12,
    marginBottom: 4,
  },
  cinemaResetBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  cinemaResetBtnText: {
    fontFamily: fonts.headingBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  cinemaScrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 126,
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: '#EEF2FF',
  },
  moreBtnText: { fontFamily: fonts.headingBold, fontSize: 13, color: colors.brand },
  searchBoxTop: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  searchBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginBottom: spacing.lg },
  sectionCount: { fontFamily: fonts.headingBold, fontSize: 11.5 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: colors.textHeading },
  starsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  starsChipText: { fontFamily: fonts.headingBold, fontSize: 13, color: '#92400E' },
  subtitle: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 20,
    color: colors.textHeading,
    letterSpacing: -0.3,
  },
  videoSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    marginBottom: spacing.md,
  },
  videoSearchInput: {
    flex: 1,
    fontFamily: fonts.bodyRegular,
    fontSize: 12,
    color: colors.textHeading,
    padding: 0,
  },
});
