import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { IconKey, Screen } from '@/ui/components';
import { TabIcon } from '@/ui/TabIcon';

const PetBody = lazy(() => import('@/ui/nav/chunk').then((m) => ({ default: m.PetBody })));

/** Pet: your companion, its room and its journal, with your profile, health and settings beside it. */
export default function PetTab() {
  const { t } = useTranslation();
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
          <PetBody />
        </Suspense>
      </AreaStrings>
    </Screen>
  );
}
