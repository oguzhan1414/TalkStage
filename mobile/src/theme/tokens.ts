import { t } from '../i18n';
/**
 * Spekvia design tokens — the one place for colours.
 *
 * The current look (Nov 2026) is white floors, ink type and buttons, one pastel per tab, the lesson palette and the
 * Kelimeler cream/ink palette: `neutral`, `tabColors`, `lessonPalette`, `vocabPalette` below.
 * `colors` is the older indigo "Light Edition" set; many screens still read it. Do not use `colors.brand` in new
 * work, and when you touch a screen, swap its fixed hex values for the named tokens here.
 */

/** Plain neutrals of the current look: white floors, ink type and buttons. */
export const neutral = {
  white: '#FFFFFF',
  black: '#000000',
  ink: '#111111',
  body: '#3A3A3F',
  muted: '#6B6B6B',
  faint: '#8A8A90',
  line: '#E2E2E6',
  lineSoft: '#EFEFF1',
  lineStrong: '#C8C8CE',
  surfaceAlt: '#F5F5F7',
} as const;

/**
 * The profile look, shared by Profil and the pages it opens (Gelişimim, Rozetlerim, Hata Defterim, Mivo'nun
 * Hatırladıkları, the level and reminder sheets): cream floor, white cards with a soft shadow, ink type, and the tab
 * bar's pastels as [soft tile, ink] pairs.
 */
export const profileLook = {
  floor: '#FBF7F1',
  card: '#FFFFFF',
  soft: '#F4EFE7',
  line: '#EFEAE2',
  ink: '#111111',
  body: '#4A4A4F',
  muted: '#8A8A90',
  peach: ['#FFEDE0', '#E8833F'],
  lav: ['#EFEAFF', '#7A5AF0'],
  mint: ['#E3F6EB', '#2FA568'],
  sky: ['#E3F0FF', '#3B8BE0'],
  coral: ['#FFE6E2', '#E5484D'],
  gold: ['#FFF4D6', '#C98A00'],
  slate: ['#EEF0F3', '#5F6672'],
} as const;

/** The white cards' soft shadow in the profile look. */
export const softCard = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  shadowColor: '#000000',
  shadowOpacity: 0.05,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 },
  elevation: 2,
} as const;

/** One pastel per tab: `tint` is the active pill, `deep` the icon fill (Bugün peach, Sahneler lavender, Kelimeler mint, Profil sky). */
export const tabColors = {
  home: { tint: '#FFE8D6', deep: '#F3A26B' },
  scenes: { tint: '#ECE7FF', deep: '#8B6CF0' },
  vocab: { tint: '#DDF4E7', deep: '#3FB67A' },
  profile: { tint: '#DDEEFF', deep: '#4A9BE8' },
} as const;

/**
 * Lesson look: white floor, ink black for selection and buttons, gold for stars and finished parts, and a soft colour
 * code for grammar: peach (I / am, the first speaker) and lavender (you / are, the second speaker).
 */
export const lessonPalette = {
  /** Selection, progress, buttons: ink black. */
  accent: neutral.ink,
  /** Pressed / deeper accent. */
  accentDeep: neutral.black,
  /** Kept for components that still draw a gradient: a flat ink. */
  grad: [neutral.ink, neutral.ink] as const,
  /** Peach: the reading lesson's colour and the first colour of the grammar code. */
  accentTint: '#FFF0EA',
  accentLine: '#FFD3C4',
  peachInk: '#A2462A',
  /** Lavender: the second colour of the grammar code. */
  lavTint: '#F2EFFF',
  lavLine: '#E4DDFF',
  lavInk: '#5B3FD0',
  /** Stars and finished parts. */
  gold: '#F5A300',
  goldTint: '#FFF4D6',
  /** Right / wrong. */
  okTint: '#F0FDF4',
  ok: '#16A34A',
  okInk: '#15803D',
  badTint: '#FFF1F2',
  bad: '#E11D48',
  badInk: '#BE123C',
  /** Text. */
  ink: neutral.ink,
  body: neutral.body,
  muted: neutral.muted,
  /** Hairlines and card borders. */
  line: neutral.line,
  lineSoft: neutral.lineSoft,
  lineStrong: neutral.lineStrong,
  /** Page and secondary surfaces. */
  floor: neutral.white,
  surfaceAlt: neutral.surfaceAlt,
} as const;

/**
 * The Kelimeler (word bank) look: cream paper, white cards, ink navy for type and the main buttons, and the
 * word-type colours of the word pictures (noun mint, verb coral, adjective sun, adverb sky). No purple here.
 */
export const vocabPalette = {
  floor: '#FBF7F1',
  card: neutral.white,
  line: '#EDE7DD',
  ink: '#1F2A44',
  inkSoft: '#5B6478',
  mint: '#6CC4A1',
  mintSoft: '#E6F5EE',
  mintDeep: '#2F8F6B',
  coral: '#F2836B',
  coralSoft: '#FDEBE6',
  coralDeep: '#C9533A',
  sun: '#F4C152',
  sunSoft: '#FDF3DC',
  sunDeep: '#A87A14',
  sky: '#8EC5E8',
  skySoft: '#E7F3FB',
  skyDeep: '#2F7AAE',
  gold: '#E8A93B',
} as const;

/** Older indigo "Light Edition" tokens (Aug 2026). Still read by many screens; prefer the sets above in new work. */
export const colors = {
  background: '#FFFFFF', // Pure White
  backgroundSecondary: '#F8FAFC', // Porcelain Base
  surface: '#FFFFFF', // Surface Card
  surfacePorcelain: '#FAFBFD',
  brand: '#4F46E5', // Royal Indigo
  accent: '#0EA5E9', // Electric Cyan
  success: '#10B981', // Fresh Emerald
  warning: '#F59E0B', // Amber
  error: '#F43F5E', // Coral Sunset
  textHeading: '#0F172A',
  textBody: '#475569',
  // Darkened from the design doc's #94A3B8 (2.56:1 on white — fails WCAG AA
  // for normal text, which this is used for via typography.caption) to a
  // value in the same blue-gray family that clears 4.5:1.
  textMuted: '#687689',
  border: 'rgba(226, 232, 240, 0.8)',
  borderLight: '#F1F5F9',
} as const;

export const cefrAura: Record<string, string> = {
  A1: '#10B981', // Fresh Emerald
  A2: '#0EA5E9', // Electric Sky
  B1: '#6366F1', // Royal Indigo
  B2: '#8B5CF6', // Vivid Purple
  C1: '#F59E0B', // Sunset Amber
  C2: '#EC4899', // Diamond Rose
};

export const cefrThemes: Record<
  string,
  { title: string; subtitle: string; icon: string; islandName: string; accentColor: string }
> = {
  A1: {
    title: t("Kahve Limanı"),
    subtitle: t("Temel Günlük Diyaloglar & Tanışma"),
    icon: '☕',
    islandName: t("Başlangıç Takımadası"),
    accentColor: '#10B981',
  },
  A2: {
    title: t("Seyahat Koyu"),
    subtitle: t("Havalimanı, Otel & Şehir İçi Ulaşım"),
    icon: '✈️',
    islandName: t("Keşif Körfezi"),
    accentColor: '#0EA5E9',
  },
  B1: {
    title: t("Kariyer Platosu"),
    subtitle: t("İş Mülakatları, Vize & Profesyonel Sohbet"),
    icon: '💼',
    islandName: t("İş Dünyası Vadisi"),
    accentColor: '#6366F1',
  },
  B2: {
    title: t("Liderlik Zirvesi"),
    subtitle: t("Mimari Kararlar, B2B Sunum & Spontane Tartışma"),
    icon: '🚀',
    islandName: t("Global Zirve"),
    accentColor: '#8B5CF6',
  },
  C1: {
    title: t("Ustalık Kalesi"),
    subtitle: t("Soyut Fikirler, Hızlı Müzakere & Kriz Yönetimi"),
    icon: '🏛️',
    islandName: t("Akıcı Diplomasi Arenası"),
    accentColor: '#F59E0B',
  },
  C2: {
    title: t("Elmas Taç"),
    subtitle: t("Ana Dil Yetkinliğinde Edebi & Teknik İfade"),
    icon: '👑',
    islandName: t("Kusursuz Dil Sarayı"),
    accentColor: '#EC4899',
  },
};

export const gradients = {
  airyIndigo: ['#4F46E5', '#0EA5E9'] as const,
  successMint: ['#10B981', '#34D399'] as const,
  warmAmber: ['#F59E0B', '#F97316'] as const,
  royalViolet: ['#8B5CF6', '#6366F1'] as const,
};

export const glass = {
  background: 'rgba(255, 255, 255, 0.85)',
  border: 'rgba(226, 232, 240, 0.8)',
  blur: 20,
};

export const shadow = {
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  porcelain: {
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  glow: {
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 8,
  },
} as const;

export const radii = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Font family names as registered via `useFonts` in App.tsx. */
export const fonts = {
  headingBold: 'PlusJakartaSans_700Bold',
  headingSemiBold: 'PlusJakartaSans_600SemiBold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  mono: 'JetBrainsMono_400Regular',
} as const;

export const typography = {
  h1: { fontFamily: fonts.headingBold, fontSize: 32, letterSpacing: -0.025 * 32, color: colors.textHeading },
  h2: { fontFamily: fonts.headingBold, fontSize: 24, letterSpacing: -0.025 * 24, color: colors.textHeading },
  h3: { fontFamily: fonts.headingSemiBold, fontSize: 18, letterSpacing: -0.025 * 18, color: colors.textHeading },
  body: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 15 * 1.65, color: colors.textBody },
  bodyMedium: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 15 * 1.65, color: colors.textBody },
  caption: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 13 * 1.65, color: colors.textMuted },
  mono: { fontFamily: fonts.mono, fontSize: 14, color: colors.textHeading },
} as const;
