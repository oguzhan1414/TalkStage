import type { AnimationObject } from 'lottie-react-native';

/** Small Lottie moments (vector JSON, a few KB each), recoloured to the app palette. See components/LottieMoment.tsx. */
export const lottieAnims = {
  /** Correct answer: a ring and a tick drawing in (lesson feedback). */
  check: require('../../assets/lottie/check.json'),
  /** The tick alone, in white, for the green answer disc. */
  checkWhite: require('../../assets/lottie/check_white.json'),
  /** The streak flame (lesson finish). Loops. */
  streak: require('../../assets/lottie/streak.json'),
  /** Bars rising with an arrow: a level finished (Bugün). */
  levelUp: require('../../assets/lottie/levelup.json'),
  /** An envelope opening with a card rising out of it: Mivo's letter at the end of a unit (Bugün). From LottieFiles
   *  ("Open envelope", Lottie Simple License), hearts removed, recoloured peach and cream. Play frames 0–110. */
  letter: require('../../assets/lottie/letter.json'),
  /** A crown badge that wobbles with sparkles: the Pro button on Bugün. From LottieFiles ("Premium button
   *  animation", Lottie Simple License), shifted toward the app gold. */
  pro: require('../../assets/lottie/pro.json'),
} as Record<'check' | 'checkWhite' | 'streak' | 'levelUp' | 'letter' | 'pro', AnimationObject>;
