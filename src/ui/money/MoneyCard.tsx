import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { monthDue } from '@/core/money/money';
import { useMoneyMonths } from '@/store/hooks';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { type } from '../tokens';
import { MonthLook } from './MonthLook';

/** On Today only at the turn of the month, while that month's look back is still to write. */
export function MoneyCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const months = useMoneyMonths();
  const due = useMemo(() => monthDue(today, new Set(months.map((m) => m.month))), [months, today]);
  if (!due) return null;
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.card')}</Text>
      <MonthLook key={due} month={due} />
      <Button kind="quiet" label={t('money.open')} onPress={() => router.push('/money')} />
    </Card>
  );
}
