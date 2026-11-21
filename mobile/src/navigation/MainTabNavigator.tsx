import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { PathHomeScreen } from '../screens/PathHomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ScenariosScreen } from '../screens/ScenariosScreen';
import { VocabScreen } from '../screens/VocabScreen';
import { fonts } from '../theme/tokens';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const BAR_HEIGHT = 56;
type TabIcon = ComponentProps<typeof Ionicons>['name'];

const TAB_CONFIG: Record<
  keyof MainTabParamList,
  { label: string; icon: TabIcon; activeIcon: TabIcon }
> = {
  Home: { label: t("Bugün"), icon: 'home-outline', activeIcon: 'home' },
  Scenarios: { label: t("Konuş"), icon: 'mic-outline', activeIcon: 'mic' },
  Vocab: { label: t("Kelimeler"), icon: 'book-outline', activeIcon: 'book' },
  Profile: { label: t("Profil"), icon: 'person-outline', activeIcon: 'person' },
};

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const bottomMargin = Math.max(insets.bottom, 16);
  const sideMargin = Math.max(insets.left, insets.right) + 12;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { position: 'absolute', height: BAR_HEIGHT },
      }}
      tabBar={({ state, descriptors, navigation }) => {
        const activeStyle = descriptors[state.routes[state.index].key].options.tabBarStyle;
        const { display } = (StyleSheet.flatten(activeStyle) as ViewStyle | undefined) ?? {};
        if (display === 'none') return null;

        return (
          <View
            pointerEvents="box-none"
            style={[styles.barPosition, { bottom: bottomMargin, left: sideMargin, right: sideMargin }]}
          >
            <View accessibilityRole="tablist" style={styles.floatingBar}>
              {state.routes.map((route, index) => {
                const isFocused = state.index === index;
                const config = TAB_CONFIG[route.name as keyof MainTabParamList];

                const onPress = () => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });

                  if (!isFocused && !event.defaultPrevented) {
                    navigation.navigate(route.name);
                  }
                };

                return (
                  <Pressable
                    key={route.key}
                    onPress={onPress}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={config.label}
                    style={({ pressed }) => [styles.tabItem, isFocused && styles.tabItemActive, pressed && styles.tabItemPressed]}
                  >
                    <Ionicons name={isFocused ? config.activeIcon : config.icon} size={isFocused ? 18 : 21} color={isFocused ? '#FFFFFF' : '#6B6B6B'} />
                    {isFocused ? (
                      <Text style={styles.tabLabel} numberOfLines={1}>
                        {config.label}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      }}
    >
      <Tab.Screen name="Home" component={PathHomeScreen} />
      <Tab.Screen name="Scenarios" component={ScenariosScreen} />
      <Tab.Screen name="Vocab" component={VocabScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  barPosition: {
    position: 'absolute',
    alignItems: 'center',
  },
  floatingBar: {
    height: BAR_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
      },
    }),
  },
  tabItem: {
    minWidth: 44,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
  },
  tabItemActive: {
    backgroundColor: '#111111',
    paddingHorizontal: 16,
  },
  tabLabel: {
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  tabItemPressed: {
    transform: [{ scale: 0.95 }],
  },
});
