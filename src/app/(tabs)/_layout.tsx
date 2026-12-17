import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SpotId } from '@/core/guide/guide';
import { Spot } from '@/ui/guide/Spot';
import { TabIcon, type TabName } from '@/ui/TabIcon';
import { useColors } from '@/ui/theme';
import { floatShadow, maxContentWidth, space } from '@/ui/tokens';

/**
 * Four places, one tap away from anywhere: Today, Trends, Life (everything you can do) and Pet.
 * The bar floats above the page as a rounded pill; tab pages leave room for it (Screen `large`).
 * Each tab is a drawn icon with its word under it; the open one sits on a soft pill. See ADR 53.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // On a wide window the bar stays as wide as the page it belongs to.
  const side = Math.max(space.lg, (useWindowDimensions().width - maxContentWidth) / 2 + space.lg);
  const tab = (name: Extract<TabName, SpotId>, title: string) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarLabel: ({ focused, color }: { focused: boolean; color: ColorValue }) => (
      <Text style={[styles.label, { color, fontWeight: '600' }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {title}
      </Text>
    ),
    tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
      <Spot id={name}>
        <TabIcon name={name} color={typeof color === 'string' ? color : colors.accent} filled={focused} />
      </Spot>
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
          left: side,
          right: side,
          bottom: 12 + insets.bottom,
          height: 70,
          paddingBottom: 0,
          borderRadius: 35,
          borderTopWidth: 0,
          backgroundColor: colors.surface,
          boxShadow: floatShadow,
        },
        tabBarItemStyle: { borderRadius: 29, margin: 4, overflow: 'hidden', paddingVertical: 4 },
        tabBarLabelPosition: 'below-icon',
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={tab('today', t('today.title'))} />
      <Tabs.Screen name="trends" options={tab('trends', t('trends.title'))} />
      <Tabs.Screen name="garden" options={tab('garden', t('garden.title'))} />
      <Tabs.Screen name="pet" options={tab('pet', t('you.title'))} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, lineHeight: 18 },
});
