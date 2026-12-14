import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon, type TabName } from '@/ui/TabIcon';
import { useColors, useElevation } from '@/ui/theme';

/**
 * Three places, one tap away from anywhere: Today, the Garden of everything you can do, and You.
 * The bar floats above the page as a rounded pill; tab pages leave room for it (Screen `large`).
 * Each tab is a drawn icon, and only the open tab shows its word beside it.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  const float = useElevation('float');
  const insets = useSafeAreaInsets();
  const tab = (name: TabName, title: string) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarLabel: ({ focused, color }: { focused: boolean; color: ColorValue }) =>
      focused ? (
        <Text style={[styles.label, { color }]} numberOfLines={1}>
          {title}
        </Text>
      ) : null,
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
        tabBarLabelPosition: 'beside-icon',
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={tab('today', t('today.title'))} />
      <Tabs.Screen name="garden" options={tab('garden', t('garden.title'))} />
      <Tabs.Screen name="you" options={tab('you', t('you.title'))} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '700', marginLeft: 6 },
});
