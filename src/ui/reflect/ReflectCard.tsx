import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { type } from '../tokens';
import { Question } from './Question';

/** Tonight's question on Today. Today shows it from 6 in the evening. */
export function ReflectCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('reflect.card')}</Text>
      <Question today={today} />
      <Button kind="quiet" label={t('reflect.open')} onPress={() => router.push('/reflect')} />
    </Card>
  );
}
