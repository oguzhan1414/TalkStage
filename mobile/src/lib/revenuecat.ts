import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';

const IOS_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
const ANDROID_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;

export const PRO_ENTITLEMENT_ID = 'pro';

/** Expo Go has no Play / App Store billing module: RevenueCat refuses a real store key there, so it stays off. */
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const isRevenueCatConfigured = !inExpoGo && Boolean(Platform.OS === 'ios' ? IOS_API_KEY : ANDROID_API_KEY);

/**
 * `appUserID` is set to the Supabase auth user id on purpose — backend's
 * RevenueCat webhook matches purchases back to `subscriptions` rows by this
 * id (see `backend/CLAUDE.md`'s API contract note on Görev 19). Without it,
 * the webhook can't tell which Spekvia account a purchase belongs to.
 */
export function configureRevenueCat(supabaseUserId: string) {
  const apiKey = Platform.OS === 'ios' ? IOS_API_KEY : ANDROID_API_KEY;
  if (!apiKey || !isRevenueCatConfigured) return;
  try {
    Purchases.configure({ apiKey, appUserID: supabaseUserId });
  } catch {
    // A build without the native module: purchases stay off, the rest of the app works.
  }
}

export async function isProUser(): Promise<boolean> {
  // Local testing only: EXPO_PUBLIC_DEV_FORCE_PRO=true in a dev build (Expo Go / dev client) unlocks Pro screens.
  // `__DEV__` is false in every store build, so this can never reach real users.
  if (__DEV__ && process.env.EXPO_PUBLIC_DEV_FORCE_PRO === 'true') return true;
  if (!isRevenueCatConfigured) return false;
  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return Boolean(customerInfo.entitlements.active[PRO_ENTITLEMENT_ID]);
  } catch {
    return false;
  }
}
