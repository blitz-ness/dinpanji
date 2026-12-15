import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Button, IconKey, Screen } from '@/ui/components';
import { TabIcon } from '@/ui/TabIcon';

const YouTop = lazy(() => import('@/ui/nav/chunk').then((m) => ({ default: m.YouTop })));

/** Me: your companion, profile, health, weekly review and gentle season, with Settings behind a key. Trends has the numbers. */
export default function YouScreen() {
  const { t } = useTranslation();
  const store = useAppStore();
  return (
    <Screen
      large
      title={t('you.title')}
      right={
        <IconKey label={t('settings.title')} onPress={() => router.push('/settings')}>
          {(color) => <TabIcon name="settings" color={color} size={22} />}
        </IconKey>
      }
    >
      <AreaStrings>
        <Suspense fallback={null}>
          <YouTop />
          <Button
            kind="quiet"
            label={t('counts.change')}
            onPress={() => {
              store.setValue(VALUES.pulseCountsOpen, true);
              router.navigate('/');
            }}
          />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
