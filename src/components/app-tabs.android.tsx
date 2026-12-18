import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Lumina, Radius } from '@/constants/theme';

const TAB_META: Record<string, { label: string; icon: AndroidSymbol }> = {
  index: { label: 'Home', icon: 'home' },
  library: { label: 'Library', icon: 'menu_book' },
  practice: { label: 'PYQs', icon: 'description' },
  quizzes: { label: 'Quizzes', icon: 'help' },
  profile: { label: 'Profile', icon: 'person' },
};

function FloatingTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { bottom: insets.bottom + 12 }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const focused = state.index === index;

          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              android_ripple={{ color: Lumina.primaryContainer, borderless: true, radius: 32 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              style={styles.item}>
              <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                <SymbolView
                  name={{ ios: 'circle', android: meta.icon }}
                  size={22}
                  tintColor={focused ? Lumina.primary : Lumina.textMuted}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, focused && styles.labelActive]}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="library" />
      <Tabs.Screen name="practice" />
      <Tabs.Screen name="quizzes" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 20,
    right: 20,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.full,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: Lumina.surfaceDim,
    elevation: 14,
    shadowColor: Lumina.primary,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  iconPill: {
    width: 48,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: Lumina.primaryContainer,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: Lumina.textMuted,
  },
  labelActive: {
    color: Lumina.primary,
    fontWeight: '800',
  },
});
