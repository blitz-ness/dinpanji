import '@/i18n';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ReminderSync } from '@/reminders/ReminderSync';
import { SnapshotKeeper } from '@/store/SnapshotKeeper';
import { StoreProvider } from '@/store/StoreProvider';
import { SyncProvider } from '@/store/SyncProvider';
import { useColors } from '@/ui/theme';
import { WidgetSync } from '@/widgets/WidgetSync';

export default function RootLayout() {
  const colors = useColors();
  return (
    <SafeAreaProvider>
      <StoreProvider fallback={<View style={{ flex: 1, backgroundColor: colors.background }} />}>
        <SyncProvider>
          <ReminderSync />
          <SnapshotKeeper />
          <WidgetSync />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </SyncProvider>
      </StoreProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
