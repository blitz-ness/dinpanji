import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { AreaStrings } from '@/i18n/AreaStrings';
import { IconKey, Screen } from '@/ui/components';
import { ProgressBody } from '@/ui/progress/ProgressBody';
import { TabIcon } from '@/ui/TabIcon';

const YouTop = lazy(() => import('@/ui/nav/chunk').then((m) => ({ default: m.YouTop })));

/** You: your companion, profile, health, weekly review and gentle season, then how your habits are going. */
export default function YouScreen() {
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
          <YouTop />
        </Suspense>
      </AreaStrings>
      <ProgressBody />
    </Screen>
  );
}
