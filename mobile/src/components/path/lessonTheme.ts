/**
 * Lesson look (the lesson-flow design, Nov 2026): white floor, ink black for selection and buttons, gold for stars and
 * finished parts, and a soft colour code for grammar: peach (I / am, the first speaker) and lavender (you / are, the
 * second speaker). The lesson screen and its step components read their colours from here.
 */
export const LT = {
  /** Selection, progress, buttons: ink black. */
  accent: '#111111',
  /** Pressed / deeper accent. */
  accentDeep: '#000000',
  /** Kept for components that still draw a gradient: a flat ink. */
  grad: ['#111111', '#111111'] as const,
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
  ink: '#111111',
  body: '#3A3A3F',
  muted: '#6B6B6B',
  /** Hairlines and card borders. */
  line: '#E2E2E6',
  lineSoft: '#EFEFF1',
  lineStrong: '#C8C8CE',
  /** Page and secondary surfaces. */
  floor: '#FFFFFF',
  surfaceAlt: '#F5F5F7',
} as const;
