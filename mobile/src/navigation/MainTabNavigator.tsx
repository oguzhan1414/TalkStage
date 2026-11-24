import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useEffect, useRef, type ComponentType } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWindowDimensions } from 'react-native';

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
const BAR_PAD = 8;
type TabIconComponent = ComponentType<{ fill: string; ink: string; size?: number }>;

/** Each tab has its own colour, the same family as the islands on Today: peach, lavender, mint, sky. */
const TAB_CONFIG: Record<keyof MainTabParamList, { label: string; Icon: TabIconComponent; tint: string; deep: string }> = {
  Home: { label: t("Bugün"), Icon: HomeIcon, tint: '#FFE8D6', deep: '#F3A26B' },
  Scenarios: { label: t("Sahneler"), Icon: TalkIcon, tint: '#ECE7FF', deep: '#8B6CF0' },
  Vocab: { label: t("Kelimeler"), Icon: BookIcon, tint: '#DDF4E7', deep: '#3FB67A' },
  Profile: { label: t("Profil"), Icon: ProfileIcon, tint: '#DDEEFF', deep: '#4A9BE8' },
};

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const bottomMargin = Math.max(insets.bottom, 16);
  const sideMargin = Math.max(insets.left, insets.right) + 14;
  const { width: winW } = useWindowDimensions();
  /** Four equal slots, measured, so the tiles sit at exactly the same distance from each other. */
  const slotW = Math.floor((winW - sideMargin * 2 - BAR_PAD * 2) / 4);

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
                    style={({ pressed }) => [styles.tabItem, { width: slotW }, pressed && styles.tabItemPressed]}
                  >
                    <TabTile config={config} focused={isFocused} />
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

/**
 * One tab: its icon on a soft tile in the tab's colour and its name under it. The open tab's tile fills with the
 * deeper colour (white icon), grows a little with a spring and its name turns bold ink.
 */
function TabTile({ config, focused }: { config: (typeof TAB_CONFIG)[keyof MainTabParamList]; focused: boolean }) {
  const grow = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(grow, { toValue: focused ? 1 : 0, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, [focused, grow]);
  return (
    <>
      <Animated.View
        style={[
          styles.tile,
          { backgroundColor: focused ? config.deep : config.tint },
          focused && [styles.tileOn, { shadowColor: config.deep }],
          { transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }, { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }] },
        ]}
      >
        <config.Icon fill={focused ? 'rgba(255,255,255,0.35)' : config.deep} ink={focused ? '#FFFFFF' : '#111111'} size={22} />
      </Animated.View>
      <Text style={[styles.tabLabel, focused && styles.tabLabelOn]} numberOfLines={1}>
        {config.label}
      </Text>
    </>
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
    justifyContent: 'center',
    paddingHorizontal: BAR_PAD,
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
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 24,
  },
  tile: {
    width: 46,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: fonts.headingSemiBold,
    fontSize: 11,
    color: '#6B6B6B',
  },
  tabLabelOn: {
    fontFamily: fonts.headingBold,
    color: '#111111',
  },
  tileOn: {
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tabItemPressed: {
    transform: [{ scale: 0.95 }],
  },
});
