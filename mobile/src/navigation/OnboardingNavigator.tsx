import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { OnboardingChatScreen } from '../screens/onboarding/OnboardingChatScreen';
import type { OnboardingStackParamList } from './types';

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

/** One chat with Mivo that ends in the first lesson (the signed-out welcome already greeted and set the language). */
export function OnboardingNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, gestureEnabled: false }}>
      <Stack.Screen name="Chat" component={OnboardingChatScreen} />
    </Stack.Navigator>
  );
}
