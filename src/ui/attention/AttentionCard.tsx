import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';

import { Button, Card } from '../components';
import { useClock } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';
import { Intention, OfflineNow, PullForm, useAttentionDay, useMinute } from './AttentionParts';

/** Attention on Today: the offline block, the phone intention and a note when something pulls you away. */
export function AttentionCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const clock = useClock();
  const minute = useMinute();
  const day = useAttentionDay(today);
  const upcoming = day && day.offlineStart >= 0 && minute < day.offlineStart;
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('attention.card')}</Text>
      <OfflineNow day={day} />
      {upcoming ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('attention.offlinePlanned', { start: clock(day.offlineStart), end: clock(day.offlineStart + day.offlineMinutes) })}
        </Text>
      ) : null}
      <Intention today={today} day={day} />
      <PullForm today={today} />
      <Button kind="quiet" label={t('attention.open')} onPress={() => router.push('/attention')} />
    </Card>
  );
}
