import type { SceneHints, ScenePlayPayload } from '../lib/sceneTwists';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { VocabFocus } from '../lib/vocabGroups';
import type { SessionOut } from '../types/api';
import type { FreeChatChoice } from '../lib/chatStyle';

export type AuthStackParamList = {
  AuthWelcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
};

export type AuthStackScreenProps<T extends keyof AuthStackParamList> = NativeStackScreenProps<
  AuthStackParamList,
  T
>;

/** Onboarding: one chat with Mivo. Answers live in `useOnboarding()`'s `draft`, not in params. */
export type OnboardingStackParamList = {
  /** The whole onboarding as one chat with Mivo (screens/onboarding/OnboardingChatScreen.tsx). */
  Chat: undefined;
};

export type OnboardingStackScreenProps<T extends keyof OnboardingStackParamList> = NativeStackScreenProps<
  OnboardingStackParamList,
  T
>;

export type MainTabParamList = {
  Home: { resumeStepId?: string } | undefined;
  Scenarios: { openSceneId?: string } | undefined;
  /** From Gruplarım: practise or browse one level or one tag of the word bank. */
  Vocab: { practice?: VocabFocus; browse?: VocabFocus } | undefined;
  Profile: undefined;
};

/**
 * Root stack: `Auth` while there's no session, then `Onboarding` until the
 * user has picked interests, then `Main` (tab navigator) with
 * `LiveConversationRoom` and `Scorecard` as sibling screens pushed on top of it.
 */
/** End of a path unit. `sceneId`: the written unit-end scene (data/path/unitScenes.ts); without one the room runs the
 * old free rehearsal. */
export type UnitFocus = {
  stepId: string;
  title: string;
  situation?: string;
  points: string[];
  words: string[];
  sceneId?: string;
};

export type RootStackParamList = {
  /** The unit-end scene's card before the room: what happens, who you talk to, the goals, how long it takes. */
  UnitSceneIntro: { unitFocus: UnitFocus };
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Onboarding: NavigatorScreenParams<OnboardingStackParamList>;
  Main: NavigatorScreenParams<MainTabParamList>;
  // `scenarioId`/`scenarioTitle` are omitted when arriving via deep link
  // (`spekvia://scenario/:slug` only ever carries the slug) — the screen
  // resolves them itself via `GET /scenarios/{slug}` when missing.
  LiveConversationRoom: { scenarioSlug: string; scenarioId?: string; scenarioTitle?: string };
  // Topic-less live voice room (+ optional `scene`: live variation of a video scene via `WS /ws/scene-play`) — Home's FAB and Profile's "Serbest Yazma"
  // card. Backed by `WS /ws/free-chat` (no `scenarios` row, see
  // `backend/app/api/routes/freechat_session.py`), so unlike
  // `LiveConversationRoom` it takes no params at all.
  FreeChatRoom:
    | {
        scene?: ScenePlayPayload;
        twistTitle?: string;
        twistEmoji?: string;
        twistHint?: string;
        // Sesli sahne ipucu (Başlangıç): hedefler + anahtar ifadeler; yoksa ipucu düğmesi görünmez.
        sceneHints?: SceneHints;
        /** End of a path unit: Mivo coaches a real-life rehearsal with the unit's grammar and words; stars go to `stepId`. */
        unitFocus?: UnitFocus;
        /** Mivo button on Bugün: the last path episode the learner read, so Mivo talks about it. */
        storyFocus?: { title: string; grammar?: string; story?: string; summary?: string; words?: string[] };
        /** 'path': the learning path's unit-end scene (its own free daily allowance on the server). */
        origin?: 'path';
        /** Picked on 'Ne konuşalım?': the learner's day, one scene (backend topic id) or a topic of their own. */
        chat?: FreeChatChoice;
        // Set when opened from a grammar lesson / Bugün's chapter path (topic practice) or the chapter check
        // (title only). The room then steers the talk to that structure; `topicCode` ("A1_G01") attributes
        // corrections and the "practice done" flag to the topic.
        focusTopic?: { title: string; formula?: string; targetWords?: string[]; topicCode?: string };
        // "Mivo ile Tekrar" node (every few topics on Bugün): the last topics to recall in conversation.
        reviewId?: string;
        reviewTopics?: { code?: string; title: string; formula?: string; targetWords?: string[] }[];
      }
    | undefined;
  Scorecard: { session: SessionOut; scenarioTitle: string; wordsAddedCount: number };
  Paywall: undefined;
  FreeChatSetup: undefined;
  Badges: undefined;
  // Settings (reminder, sound, language, account and help), behind the gear on the `Profile` tab.
  MistakesNotebook: undefined;
  MivoMemory: undefined;
  VocabLibrary: undefined;
  VocabDecks: undefined;
  MispronouncedWords: undefined;
  /** "Kelime Odaları" (data/wordRooms.ts). */
  WordRooms: undefined;
  /** `pathStepId`: opened as a word section of the learning path (marks that step done at the end). */
  WordRoom: { roomId: string; pathStepId?: string };
  /** New learning path (docs/yeni-ogrenme-yolu.md): a reading lesson and a vocabulary section. */
  PathLesson: { stepId: string };
  PathVocab: { stepId: string };
  /** The chapter/unit guide opened from the home screen. */
  /** "Gelişimim": the week or month of activity, from the profile. */
  Progress: undefined;
};

/** Tab screens compose with the root stack's props so they can navigate to `LiveConversationRoom`. */
export type MainTabScreenProps<T extends keyof MainTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;

export type LiveConversationRoomScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'LiveConversationRoom'
>;

export type FreeChatRoomScreenProps = NativeStackScreenProps<RootStackParamList, 'FreeChatRoom'>;
export type UnitSceneIntroScreenProps = NativeStackScreenProps<RootStackParamList, 'UnitSceneIntro'>;
export type FreeChatSetupScreenProps = NativeStackScreenProps<RootStackParamList, 'FreeChatSetup'>;

export type ScorecardScreenProps = NativeStackScreenProps<RootStackParamList, 'Scorecard'>;

export type PaywallScreenProps = NativeStackScreenProps<RootStackParamList, 'Paywall'>;

export type BadgesScreenProps = NativeStackScreenProps<RootStackParamList, 'Badges'>;


export type MivoMemoryScreenProps = NativeStackScreenProps<RootStackParamList, 'MivoMemory'>;
export type MistakesNotebookScreenProps = NativeStackScreenProps<RootStackParamList, 'MistakesNotebook'>;

export type VocabDecksScreenProps = NativeStackScreenProps<RootStackParamList, 'VocabDecks'>;
export type VocabLibraryScreenProps = NativeStackScreenProps<RootStackParamList, 'VocabLibrary'>;

export type MispronouncedWordsScreenProps = NativeStackScreenProps<RootStackParamList, 'MispronouncedWords'>;

export type WordRoomsScreenProps = NativeStackScreenProps<RootStackParamList, 'WordRooms'>;
export type WordRoomScreenProps = NativeStackScreenProps<RootStackParamList, 'WordRoom'>;
export type PathLessonScreenProps = NativeStackScreenProps<RootStackParamList, 'PathLesson'>;
export type PathVocabScreenProps = NativeStackScreenProps<RootStackParamList, 'PathVocab'>;
export type ProgressScreenProps = NativeStackScreenProps<RootStackParamList, 'Progress'>;


declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

