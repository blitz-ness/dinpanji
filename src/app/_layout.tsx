import '@/i18n';
// Defines the background health read; it must load with the app, not after the first paint.
import '@/health/background';

import { Stack } from 'expo-router';
import { lazy, Suspense } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguageGate } from '@/i18n/LanguageGate';
import { StoreProvider } from '@/store/StoreProvider';
import { SyncProvider } from '@/store/SyncProvider';
import { CheerHost } from '@/ui/cheer/CheerHost';
import { FocusKeeper } from '@/ui/focus/focusRun';
import { GuideHost } from '@/ui/guide/GuideHost';
import { LockGate } from '@/ui/lock/LockGate';
import { useColors } from '@/ui/theme';
import { WidgetSync } from '@/widgets/WidgetSync';

// Background keepers with no screen of their own load after the first paint, so their code stays out of every page's first load.
const ReminderSync = lazy(() => import('@/reminders/chunk').then((m) => ({ default: m.ReminderSync })));
const LifeReminders = lazy(() => import('@/reminders/chunk').then((m) => ({ default: m.LifeReminders })));
const AppLimitSync = lazy(() => import('@/reminders/chunk').then((m) => ({ default: m.AppLimitSync })));
const HealthSync = lazy(() => import('@/health/HealthSync').then((m) => ({ default: m.HealthSync })));
const WorkSync = lazy(() => import('@/work/WorkSync').then((m) => ({ default: m.WorkSync })));
const PersonaKeeper = lazy(() => import('@/ui/persona/PersonaKeeper').then((m) => ({ default: m.PersonaKeeper })));
const SnapshotKeeper = lazy(() => import('@/store/SnapshotKeeper').then((m) => ({ default: m.SnapshotKeeper })));

export default function RootLayout() {
  const colors = useColors();
  const blank = <View style={{ flex: 1, backgroundColor: colors.background }} />;
  return (
    <SafeAreaProvider>
      <StoreProvider fallback={blank}>
        <LanguageGate fallback={blank}>
          <SyncProvider>
            <FocusKeeper />
            <WidgetSync />
            <Suspense fallback={null}>
              <ReminderSync />
              <LifeReminders />
              <AppLimitSync />
              <HealthSync />
              <WorkSync />
              <SnapshotKeeper />
              <PersonaKeeper />
            </Suspense>
            <LockGate>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                }}
              />
              <CheerHost />
              <GuideHost />
            </LockGate>
          </SyncProvider>
        </LanguageGate>
      </StoreProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
