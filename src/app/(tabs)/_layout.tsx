import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon, type TabName } from '@/ui/TabIcon';
import { useColors, useElevation } from '@/ui/theme';

/**
 * The four places people go most sit in a tab bar, one tap away from anywhere. The bar floats
 * above the page as a rounded pill; tab pages leave room for it at the bottom (Screen `large`).
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  const float = useElevation('float');
  const insets = useSafeAreaInsets();
  const tab = (name: TabName, title: string) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
      <TabIcon name={name} color={typeof color === 'string' ? color : colors.accent} filled={focused} />
    ),
  });
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarActiveBackgroundColor: colors.accentSoft,
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 12 + insets.bottom,
          height: 66,
          paddingBottom: 0,
          borderRadius: 26,
          borderTopWidth: 0,
          backgroundColor: colors.surface,
          ...float,
        },
        tabBarItemStyle: { borderRadius: 20, margin: 7, overflow: 'hidden' },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={tab('today', t('today.title'))} />
      <Tabs.Screen name="focus" options={tab('focus', t('focus.title'))} />
      <Tabs.Screen name="stats" options={tab('stats', t('stats.title'))} />
      <Tabs.Screen name="settings" options={tab('settings', t('settings.title'))} />
    </Tabs>
  );
}
