/**
 * Local testing switches, read from mobile/.env. Each one is ANDed with `__DEV__`, which is false in every store
 * build, so none of them can ever reach real users. Change .env, then restart Metro with `npx expo start -c`
 * (EXPO_PUBLIC_ values are baked into the bundle).
 */

/** EXPO_PUBLIC_DEV_FORCE_PRO=true: the app treats this device as Pro (no paywalls, Pro-only steps open). */
export const DEV_FORCE_PRO = __DEV__ && process.env.EXPO_PUBLIC_DEV_FORCE_PRO === 'true';

/** EXPO_PUBLIC_DEV_UNLOCK_ALL=true: every unit and step of the learning path is open. */
export const DEV_UNLOCK_ALL = __DEV__ && process.env.EXPO_PUBLIC_DEV_UNLOCK_ALL === 'true';
