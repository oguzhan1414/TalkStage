/**
 * Central registry for static image assets in Spekvia Mobile.
 * Metro requires string-literal `require()` calls (no dynamic paths).
 */
import type { ScenarioCategory } from '../constants/categories';

/** Mivo — the app's language-explorer companion and AI conversation guide. */
export const mivoImages = {
  idle: require('../../assets/images/companion/mivo/mivo_idle.webp'),
  listening: require('../../assets/images/companion/mivo/mivo_listening.webp'),
  thinking: require('../../assets/images/companion/mivo/mivo_thinking.webp'),
  speaking: require('../../assets/images/companion/mivo/mivo_speaking.webp'),
  loading: require('../../assets/images/companion/mivo/mivo_loading.webp'),
  success: require('../../assets/images/companion/mivo/mivo_success.webp'),
} as const;

/** Round-friendly Mivo busts for the voice rooms (status strip, hint card, correction card). */
export const mivoVoiceImages = {
  wait: require('../../assets/images/companion/mivo/mivo_voice_wait.webp'),
  listen: require('../../assets/images/companion/mivo/mivo_voice_listen.webp'),
  think: require('../../assets/images/companion/mivo/mivo_voice_think.webp'),
  speak: require('../../assets/images/companion/mivo/mivo_voice_speak.webp'),
  note: require('../../assets/images/companion/mivo/mivo_voice_note.webp'),
} as const;

/**
 * The coach (the travelling turtle): the silent second character. Mivo is the learner's friend and only talks; the
 * coach never talks and appears only where something is judged or suggested: correction notes, the "Ne desem?" hint,
 * results. Sources: assets/images/coach/koc-*.png (trimmed 320 px WebP here).
 */
export const coachImages = {
  natural: require('../../assets/images/coach/coach_natural.webp'),
  fix: require('../../assets/images/coach/coach_fix.webp'),
  ok: require('../../assets/images/coach/coach_ok.webp'),
  hint: require('../../assets/images/coach/coach_hint.webp'),
  review: require('../../assets/images/coach/coach_review.webp'),
  patient: require('../../assets/images/coach/coach_patient.webp'),
  curious: require('../../assets/images/coach/coach_curious.webp'),
} as const;

/** Context-specific Mivo artwork for the Home experience. */
export const mivoHomeImages = {
  lessonGuide: require('../../assets/images/companion/mivo/mivo_lesson_guide.webp'),
  chatInvite: require('../../assets/images/companion/mivo/mivo_chat_invite.webp'),
  /** Portrait for Home's round chat button: big face, wave, heart bubble (readable at ~60 px). */
  fab: require('../../assets/images/companion/mivo/mivo_fab.webp'),
  /** Mivo with the golden mic and crown: the Spekvia Pro picture (paywall, Play subscription icon). */
  pro: require('../../assets/images/companion/mivo/mivo_pro.webp'),
} as const;


/**
 * Eski "Yankı" (fincan karakteri) görsellerinin yerine Mivo pozları. Eski dışa aktarım adları, onları
 * kullanan ekranlar değişmesin diye korunuyor; hepsi artık Mivo görsellerine işaret ediyor.
 */
export const companionImage = mivoImages.idle;
/** Büyülü/konuşma pozu (eski `yankiMagicImage`). */
export const yankiMagicImage = mivoImages.speaking;
/** Konuşma animasyonunda "ağız kapalı" yedeği: konuşan poz ile dinlenme pozu dönüşümlü gösterilir. */
export const yankiMagicMouthClosedImage = mivoImages.idle;
export const yankiGreetingImage = mivoHomeImages.chatInvite;

/** Full-screen Pro offer poster (941x1672, Turkish text + price baked in -> only shown for the Turkish UI).
 * `mivo_final_days_999` and `mivo_special_offer_999` also exist in assets/images/paywall but claim urgency / a
 * personal discount: use them only for real campaigns. */

/** Waving Mivo for the Welcome screen (transparent WebP). */
/** Mivo saying goodbye (teary, with a handkerchief) on the account deletion window. */
export const mivoSadImage = require('../../assets/images/companion/mivo/mivo_sad.webp');
export const mivoWaveImage = require('../../assets/images/companion/mivo/mivo_wave.webp');
export const yankiListeningImage = mivoImages.listening;
export const yankiCelebrateImage = mivoImages.success;

/** Başarılar ekranı başlığı (renkli ikon ailesi). */
export const premiumModuleIcons = {
  achievements: require('../../assets/images/badges/badges_header.webp'),
};



/** Chunky 3D Bottom Navigation Icons */
export const navIcons = {
  today: require('../../assets/images/nav/tab_today.webp'),
  scenes: require('../../assets/images/nav/tab_scenes.webp'),
  words: require('../../assets/images/nav/tab_words.webp'),
  profile: require('../../assets/images/nav/tab_profile.webp'),
};

/** Bento Scenario Categories (05 - 10) */
export const scenarioCategoryImages: Record<ScenarioCategory, ReturnType<typeof require>> = {
  tech: require('../../assets/images/premium/scenarios/tech-editorial.jpg'),
  career: require('../../assets/images/premium/scenarios/career-editorial.jpg'),
  visa: require('../../assets/images/premium/scenarios/visa-editorial.jpg'),
  b2b: require('../../assets/images/premium/scenarios/b2b-editorial.webp'),
  travel: require('../../assets/images/premium/scenarios/travel-editorial.webp'),
  daily: require('../../assets/images/premium/scenarios/daily-editorial.webp'),
};

/**
 * Resolves a 3D video scenario's cover-photo fallback (used when there's no
 * cover URL yet, or the real one fails to load at runtime). The video
 * scenarios' own category label set (`@talkstage/shared-data/scenariosData`'s
 * `ScenarioEntry.category`: business/interview/daily/travel/tech) doesn't
 * fully match this file's photo-library category set (b2b/career/visa/tech/
 * travel/daily) — 'business' and 'interview' need remapping. This was
 * previously copy-pasted (with the interview→career step missing) into the
 * Sinema Stüdyosu card, the Ana Ekran spotlight card, and the video modal
 * separately; now there's one place to get it right.
 */
export function resolveScenarioCategoryFallback(category: string): ReturnType<typeof require> {
  const mapped = category === 'business' ? 'b2b' : category === 'interview' ? 'career' : category;
  return scenarioCategoryImages[mapped as ScenarioCategory] ?? companionImage;
}

/** Dedicated custom cover images for 3D Video Scenarios */
export const scenarioCustomCovers: Record<string, ReturnType<typeof require>> = {
  // A1 Scenarios
  'fastfood-burger': require('../../assets/images/scenarios/fastfood-burger.webp'),
  'supermarket-checkout': require('../../assets/images/scenarios/supermarket-checkout.webp'),
  'street-directions': require('../../assets/images/scenarios/street-directions.webp'),
  'train-ticket': require('../../assets/images/scenarios/train-ticket.webp'),
  'cafe-meetup': require('../../assets/images/scenarios/cafe-meetup.webp'),
  'airport-travel': require('../../assets/images/scenarios/airport-travel.webp'),
  'hotel-checkin': require('../../assets/images/scenarios/hotel-checkin.jpg'),
  'neighbor-meetup': require('../../assets/images/scenarios/neighbor-meetup.jpg'),
  // A2 & B1 Scenarios
  'flea-market': require('../../assets/images/scenarios/flea-market.webp'),
  'local-sim-card': require('../../assets/images/scenarios/local-sim-card.webp'),
  'rooftop-social': require('../../assets/images/scenarios/rooftop-social.webp'),
  'apartment-viewing': require('../../assets/images/scenarios/apartment-viewing.webp'),
  'colleague-break': require('../../assets/images/scenarios/colleague-break.webp'),
  'car-rental': require('../../assets/images/scenarios/car-rental.webp'),
  'clothing-boutique': require('../../assets/images/scenarios/clothing-boutique.jpg'),
  'doctor-visit': require('../../assets/images/scenarios/doctor-visit.jpg'),
  'fitness-gym': require('../../assets/images/scenarios/fitness-gym.jpg'),
  'istanbul-tour': require('../../assets/images/scenarios/istanbul-tour.webp'),
  'restaurant-dinner': require('../../assets/images/scenarios/restaurant-dinner.jpg'),
  'taxi-ride': require('../../assets/images/scenarios/taxi-ride.webp'),
  'job-interview': require('../../assets/images/scenarios/job-interview.jpg'),
};

/**
 * Resolves the primary visual cover for a scenario:
 * Prefers the dedicated 3D/Pixel Art cover image, with fallback to category art.
 */
export function resolveScenarioCoverSource(scenario: { id: string; category: string; coverImage?: string }): any {
  if (scenarioCustomCovers[scenario.id]) {
    return scenarioCustomCovers[scenario.id];
  }
  return resolveScenarioCategoryFallback(scenario.category);
}


/**
 * Small flat 2D character portraits for the Konuş scene grid and its "next" row (prompts: docs/sahne_kutucuk_gorselleri.md).
 * A scene without one falls back to its wide cover.
 */
export const sceneTileImages: Record<string, ReturnType<typeof require>> = {
  'airport-travel': require('../../assets/images/scenarios/tiles/tile_airport-travel.webp'),
  'apartment-viewing': require('../../assets/images/scenarios/tiles/tile_apartment-viewing.webp'),
  'cafe-meetup': require('../../assets/images/scenarios/tiles/tile_cafe-meetup.webp'),
  'car-rental': require('../../assets/images/scenarios/tiles/tile_car-rental.webp'),
  'clothing-boutique': require('../../assets/images/scenarios/tiles/tile_clothing-boutique.webp'),
  'colleague-break': require('../../assets/images/scenarios/tiles/tile_colleague-break.webp'),
  'doctor-visit': require('../../assets/images/scenarios/tiles/tile_doctor-visit.webp'),
  'fastfood-burger': require('../../assets/images/scenarios/tiles/tile_fastfood-burger.webp'),
  'fitness-gym': require('../../assets/images/scenarios/tiles/tile_fitness-gym.webp'),
  'flea-market': require('../../assets/images/scenarios/tiles/tile_flea-market.webp'),
  'hotel-checkin': require('../../assets/images/scenarios/tiles/tile_hotel-checkin.webp'),
  'istanbul-tour': require('../../assets/images/scenarios/tiles/tile_istanbul-tour.webp'),
  'job-interview': require('../../assets/images/scenarios/tiles/tile_job-interview.webp'),
  'local-sim-card': require('../../assets/images/scenarios/tiles/tile_local-sim-card.webp'),
  'neighbor-meetup': require('../../assets/images/scenarios/tiles/tile_neighbor-meetup.webp'),
  'restaurant-dinner': require('../../assets/images/scenarios/tiles/tile_restaurant-dinner.webp'),
  'rooftop-social': require('../../assets/images/scenarios/tiles/tile_rooftop-social.webp'),
  'street-directions': require('../../assets/images/scenarios/tiles/tile_street-directions.webp'),
  'supermarket-checkout': require('../../assets/images/scenarios/tiles/tile_supermarket-checkout.webp'),
  'taxi-ride': require('../../assets/images/scenarios/tiles/tile_taxi-ride.webp'),
  'train-ticket': require('../../assets/images/scenarios/tiles/tile_train-ticket.webp'),
};

export function resolveSceneTileSource(scenario: { id: string; category: string; coverImage?: string }): any {
  return sceneTileImages[scenario.id] ?? resolveScenarioCoverSource(scenario);
}

/**
 * Small flat 2D isometric room dioramas for the Kelime Odaları grid (prompts: docs/kelime_odasi_kutucuk_gorselleri.md).
 * A room without one falls back to its photo thumbnail.
 */
export const roomTileImages: Record<string, ReturnType<typeof require>> = {
  airport: require('../../assets/images/rooms/tiles/tile_airport.webp'),
  bathroom: require('../../assets/images/rooms/tiles/tile_bathroom.webp'),
  bedroom: require('../../assets/images/rooms/tiles/tile_bedroom.webp'),
  cafe: require('../../assets/images/rooms/tiles/tile_cafe.webp'),
  camping: require('../../assets/images/rooms/tiles/tile_camping.webp'),
  classroom: require('../../assets/images/rooms/tiles/tile_classroom.webp'),
  doctor: require('../../assets/images/rooms/tiles/tile_doctor.webp'),
  garage: require('../../assets/images/rooms/tiles/tile_garage.webp'),
  garden: require('../../assets/images/rooms/tiles/tile_garden.webp'),
  grocery: require('../../assets/images/rooms/tiles/tile_grocery.webp'),
  gym: require('../../assets/images/rooms/tiles/tile_gym.webp'),
  hotel: require('../../assets/images/rooms/tiles/tile_hotel.webp'),
  kitchen: require('../../assets/images/rooms/tiles/tile_kitchen.webp'),
  living_room: require('../../assets/images/rooms/tiles/tile_living_room.webp'),
  office: require('../../assets/images/rooms/tiles/tile_office.webp'),
  street: require('../../assets/images/rooms/tiles/tile_street.webp'),
};

export function resolveRoomTileSource(room: { id: string; thumb: number }): any {
  return roomTileImages[room.id] ?? room.thumb;
}

/** Profile avatars: flat 2D portraits in the cast style, each on its own soft ground colour (see constants/avatars.ts). */
export const avatarImages = {
  campusGirl: require('../../assets/images/avatars/campus_girl.webp'),
  campusBoy: require('../../assets/images/avatars/campus_boy.webp'),
  teen: require('../../assets/images/avatars/teen.webp'),
  officeWoman: require('../../assets/images/avatars/office_woman.webp'),
  officeMan: require('../../assets/images/avatars/office_man.webp'),
  coder: require('../../assets/images/avatars/coder.webp'),
  creative: require('../../assets/images/avatars/creative.webp'),
  traveler: require('../../assets/images/avatars/traveler.webp'),
  sporty: require('../../assets/images/avatars/sporty.webp'),
  chef: require('../../assets/images/avatars/chef.webp'),
  parent: require('../../assets/images/avatars/parent.webp'),
  senior: require('../../assets/images/avatars/senior.webp'),
};

/** Onboarding art (flat 2D, transparent): what the learner struggles with, the three stages, the tour. */
export const onboardingArt = {
  struggleFreeze: require('../../assets/images/onboarding/struggle_freeze.webp'),
  struggleGrammar: require('../../assets/images/onboarding/struggle_grammar.webp'),
  struggleVocab: require('../../assets/images/onboarding/struggle_vocab.webp'),
  struggleListening: require('../../assets/images/onboarding/struggle_listening.webp'),
  levelStart: require('../../assets/images/onboarding/level_start.webp'),
  levelMid: require('../../assets/images/onboarding/level_mid.webp'),
  levelAdv: require('../../assets/images/onboarding/level_adv.webp'),
  tourStories: require('../../assets/images/onboarding/tour_stories.webp'),
  tourScenes: require('../../assets/images/onboarding/tour_scenes.webp'),
  tourReview: require('../../assets/images/onboarding/tour_review.webp'),
} as const;

/** Profile list icons and the Pro card art (flat 2D, transparent). */
export const profileArt = {
  badges: require('../../assets/images/profile/badges.webp'),
  mistakes: require('../../assets/images/profile/mistakes.webp'),
  memory: require('../../assets/images/profile/memory.webp'),
  pro: require('../../assets/images/profile/pro.webp'),
} as const;

/** 3D App States & Micro-Delights (53 - 57) */
/** The three part badges of a lesson (words, grammar, practice): gold when earned, grey before. */
export const partBadgeImages = {
  gold: [
    require('../../assets/images/badges_path/part_words.webp'),
    require('../../assets/images/badges_path/part_grammar.webp'),
    require('../../assets/images/badges_path/part_practice.webp'),
  ],
  grey: [
    require('../../assets/images/badges_path/part_words_grey.webp'),
    require('../../assets/images/badges_path/part_grammar_grey.webp'),
    require('../../assets/images/badges_path/part_practice_grey.webp'),
  ],
} as const;

export const stateImages = {
  micPermission: require('../../assets/images/states/state_mic.webp'),
  goalCelebration: require('../../assets/images/states/state_done.webp'),
  trashDelete: require('../../assets/images/states/state_delete.webp'),
  editPencil: require('../../assets/images/states/state_edit.webp'),
  xpBolt: require('../../assets/images/states/xp-bolt-minimal.webp'),
  mistakesNotebook: require('../../assets/images/profile/mistakes.webp'),
};

export const calibrationImages = {
  micPermission: require('../../assets/images/states/state_mic.webp'),
};

/** Minimal rounded achievement badges and their matching CEFR level set. */
export const badgeImages = {
  firstMic: require('../../assets/images/badges/badge_first_mic.webp'),
  perfectTake: require('../../assets/images/badges/badge_perfect_take.webp'),
  mivoFriend: require('../../assets/images/badges/badge_mivo_friend.webp'),
  vocabHunter: require('../../assets/images/badges/badge_vocab_hunter.webp'),
  pronunciationProdigy: require('../../assets/images/badges/badge_pronunciation.webp'),
  bookworm: require('../../assets/images/badges/badge_bookworm.webp'),
  lessonGraduate: require('../../assets/images/badges/badge_grammar.webp'),
  sevenDayFlame: require('../../assets/images/badges/badge_7day.webp'),
  thirtyDayMaster: require('../../assets/images/badges/badge_30day.webp'),
  hundredDayLegend: require('../../assets/images/badges/badge_100day.webp'),
  levelA2: require('../../assets/images/badges/badge_level_a2.webp'),
  levelB1: require('../../assets/images/badges/badge_level_b1.webp'),
  levelB2: require('../../assets/images/badges/badge_level_b2.webp'),
  levelC1: require('../../assets/images/badges/badge_level_c1.webp'),
  levelC2: require('../../assets/images/badges/badge_level_c2.webp'),
} as const;

/** Auth & Welcome 3D Hero Artwork */
/** Horizontal "spekvia" logo (purple lettering with the gold spark), cropped tight; aspect ratio 3.62:1. */
export const spekviaWordmark = require('../../assets/images/brand/spekvia_wordmark.webp');

/** Kelimeler (word bank) art: flat 2D on transparent ground, cream/ink palette with the word-type colours. */
export const vocabArt = {
  deckDone: require('../../assets/images/vocab/mivo_deck_done.webp'),
  emptyChest: require('../../assets/images/vocab/mivo_empty_chest.webp'),
  listening: require('../../assets/images/vocab/mivo_listening.webp'),
  coverNouns: require('../../assets/images/vocab/cover_nouns.webp'),
  coverVerbs: require('../../assets/images/vocab/cover_verbs.webp'),
  coverAdjectives: require('../../assets/images/vocab/cover_adjectives.webp'),
  iconReview: require('../../assets/images/vocab/icon_review.webp'),
  iconLibrary: require('../../assets/images/vocab/icon_library.webp'),
  iconGroups: require('../../assets/images/vocab/icon_groups.webp'),
  iconRooms: require('../../assets/images/vocab/icon_rooms.webp'),
  iconPronunciation: require('../../assets/images/vocab/icon_pronunciation.webp'),
} as const;

/** The sign-in / welcome scene: Mivo jumping in front of a Bristol café with the cast (1120x1400, cream fade at the bottom). */
export const authHeroImage = require('../../assets/images/auth/login_hero.webp');
