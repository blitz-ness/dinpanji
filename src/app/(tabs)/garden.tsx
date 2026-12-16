import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { IconKey, Screen } from '@/ui/components';
import { TabIcon } from '@/ui/TabIcon';
import { skies } from '@/ui/tokens';

const LifeSky = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.LifeSky })));
const Garden = lazy(() => import('@/ui/chunk').then((m) => ({ default: m.Garden })));

/** Life: every area as a small planet in one sky, then what is due today and one new area to try. */
export default function GardenScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      large
      title={t('garden.title')}
      sky={skies.night[0]}
      hero={
        <AreaStrings fallback={<View style={{ height: 420, backgroundColor: skies.night[0] }} />}>
          <LifeSky />
        </AreaStrings>
      }
      right={
        <IconKey onSky label={t('garden.chooseAreas')} onPress={() => router.push('/prefs/areas')}>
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
