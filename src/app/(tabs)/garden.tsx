import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { IconKey, Screen } from '@/ui/components';
import { TabIcon } from '@/ui/TabIcon';

const Garden = lazy(() => import('@/ui/nav/chunk').then((m) => ({ default: m.Garden })));

/** Life: three quick starts, every tool in a fixed spot, and the areas not yet on as seeds to plant. */
export default function GardenScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      large
      title={t('garden.title')}
      right={
        <IconKey label={t('garden.chooseAreas')} onPress={() => router.push('/prefs/areas')}>
          {(color) => <TabIcon name="settings" color={color} size={22} />}
        </IconKey>
      }
    >
      <AreaStrings>
        <Suspense fallback={null}>
          <Garden />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
