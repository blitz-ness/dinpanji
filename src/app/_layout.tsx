import '@/i18n';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguageGate } from '@/i18n/LanguageGate';
import { HealthSync } from '@/health/HealthSync';
import { ReminderSync } from '@/reminders/ReminderSync';
import { SnapshotKeeper } from '@/store/SnapshotKeeper';
import { StoreProvider } from '@/store/StoreProvider';
import { SyncProvider } from '@/store/SyncProvider';
import { FocusKeeper } from '@/ui/focus/focusRun';
import { useColors } from '@/ui/theme';
import { WidgetSync } from '@/widgets/WidgetSync';

export default function RootLayout() {
  const colors = useColors();
  const blank = <View style={{ flex: 1, backgroundColor: colors.background }} />;
  return (
    <SafeAreaProvider>
      <StoreProvider fallback={blank}>
        <LanguageGate fallback={blank}>
          <SyncProvider>
            <ReminderSync />
            <FocusKeeper />
            <HealthSync />
            <SnapshotKeeper />
            <WidgetSync />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            />
          </SyncProvider>
        </LanguageGate>
      </StoreProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
