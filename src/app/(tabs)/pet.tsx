import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { IconKey, Screen } from '@/ui/components';
import { TabIcon } from '@/ui/TabIcon';
import { skies } from '@/ui/tokens';

const PetHome = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.PetHome })));
const PetBody = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.PetBody })));

/** Pet: your companion, its room and its journal, with your profile, health and settings beside it. */
export default function PetTab() {
  const { t } = useTranslation();
  return (
    <Screen
      large
      title={t('you.title')}
      sky={skies.dusk[0]}
      hero={
        <AreaStrings fallback={<View style={{ height: 430, backgroundColor: skies.dusk[0] }} />}>
          <PetHome />
        </AreaStrings>
      }
      right={
        <IconKey onSky label={t('settings.title')} onPress={() => router.push('/settings')}>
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
