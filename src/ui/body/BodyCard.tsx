import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { BodyLog } from './BodyLog';
import { BodyWeekBars } from './BodyWeekBars';
import { RestNote } from './RestNote';
import { useBodyWeek } from './useBody';

/** Body and rest on Today: the week's mix, a quick log, a breathing break and the rest check. */
export function BodyCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const week = useBodyWeek(today);
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.week')}</Text>
      <BodyWeekBars week={week} />
      <RestNote week={week} today={today} />
      {week.restToday ? null : <BodyLog today={today} />}
      <View style={styles.row}>
        <Button label={t('body.breathe')} onPress={() => router.push('/breathe')} />
        <Button label={t('calm.stretch')} onPress={() => router.push('/stretch')} />
        <Button kind="quiet" label={t('body.open')} onPress={() => router.push('/body')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
