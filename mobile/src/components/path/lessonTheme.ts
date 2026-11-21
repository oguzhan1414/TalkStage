/**
 * Lesson look (Airbnb-like): white floor, one warm accent (coral pink), ink text, light grey hairlines.
 * The lesson screen and its step components read their colours from here, so the look can be tuned in one place.
 */
export const LT = {
  /** The one accent: buttons, picked cards, progress. */
  accent: '#FF385C',
  /** Deeper accent for text on the light tint. */
  accentDeep: '#D70466',
  /** Accent gradient (left → right). */
  grad: ['#FF385C', '#E31C5F', '#D70466'] as const,
  /** Light accent fill (chips, picked card background). */
  accentTint: '#FFF1F3',
  /** Accent border on a tinted fill. */
  accentLine: '#FFC2CD',
  /** Text. */
  ink: '#222222',
  body: '#484848',
  muted: '#717171',
  /** Hairlines and card borders. */
  line: '#DDDDDD',
  lineSoft: '#EBEBEB',
  lineStrong: '#B0B0B0',
  /** Page and secondary surfaces. */
  floor: '#FFFFFF',
  surfaceAlt: '#F7F7F7',
} as const;
