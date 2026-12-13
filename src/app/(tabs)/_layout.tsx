import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';

import { TabIcon, type TabName } from '@/ui/TabIcon';
import { useColors } from '@/ui/theme';

/** The four places people go most sit in a tab bar, one tap away from anywhere. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  const tab = (name: TabName, title: string) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
      <TabIcon name={name} color={typeof color === 'string' ? color : colors.accent} filled={focused} />
    ),
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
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
