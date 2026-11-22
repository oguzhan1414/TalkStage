import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentType } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { PathHomeScreen } from '../screens/PathHomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ScenariosScreen } from '../screens/ScenariosScreen';
import { VocabScreen } from '../screens/VocabScreen';
import { fonts } from '../theme/tokens';
import { BookIcon, HomeIcon, ProfileIcon, TalkIcon } from './TabIcons';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const BAR_HEIGHT = 72;
type TabIconComponent = ComponentType<{ fill: string; ink: string; size?: number }>;

/** Each tab has its own colour, the same family as the islands on Today: peach, lavender, mint, sky. */
const TAB_CONFIG: Record<keyof MainTabParamList, { label: string; Icon: TabIconComponent; tint: string; deep: string }> = {
  Home: { label: t("Bugün"), Icon: HomeIcon, tint: '#FFE8D6', deep: '#F3A26B' },
  Scenarios: { label: t("Konuş"), Icon: TalkIcon, tint: '#ECE7FF', deep: '#8B6CF0' },
  Vocab: { label: t("Kelimeler"), Icon: BookIcon, tint: '#DDF4E7', deep: '#3FB67A' },
  Profile: { label: t("Profil"), Icon: ProfileIcon, tint: '#DDEEFF', deep: '#4A9BE8' },
};

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const bottomMargin = Math.max(insets.bottom, 16);
  const sideMargin = Math.max(insets.left, insets.right) + 14;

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
                    // The black pill slides over to the new tab.
                    LayoutAnimation.configureNext(LayoutAnimation.create(220, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.scaleXY));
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
                    {isFocused ? (
                      // The open tab: a black pill with its icon (coloured fill, white line) and its name.
                      <>
                        <config.Icon fill={config.deep} ink="#FFFFFF" size={24} />
                        <Text style={styles.tabLabelActive} numberOfLines={1}>
                          {config.label}
                        </Text>
                      </>
                    ) : (
                      // The others: the icon on a soft tile in the tab's colour, the name always under it.
                      <>
                        <View style={[styles.tile, { backgroundColor: config.tint }]}>
                          <config.Icon fill={config.deep} ink="#111111" size={22} />
                        </View>
                        <Text style={styles.tabLabel} numberOfLines={1}>
                          {config.label}
                        </Text>
                      </>
                    )}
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
  },
  floatingBar: {
    height: BAR_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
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
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 24,
  },
  tabItemActive: {
    flex: 1.45,
    height: 54,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#111111',
    paddingHorizontal: 10,
  },
  tile: {
    width: 44,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: fonts.headingSemiBold,
    fontSize: 11,
    color: '#6B6B6B',
  },
  tabLabelActive: {
    flexShrink: 1,
    fontFamily: fonts.headingBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  tabItemPressed: {
    transform: [{ scale: 0.95 }],
  },
});
