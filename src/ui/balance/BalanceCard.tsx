import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { burnoutLevel, checkState } from '@/core/balance/cbi';
import type { DayKey } from '@/core/dates';
import { useBurnoutChecks } from '@/store/work';

import { Button, Card } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';
import { DrainedPicker } from './BalanceScreen';
import { useForecast, usePetRest } from './Forecast';

/** Balance on Today: the weekly check when it's due, the last score otherwise, and today's drained tap. */
export function BalanceCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const checks = useBurnoutChecks();
  const state = useMemo(() => checkState(checks, today), [checks, today]);
  const forecast = useForecast();
  usePetRest(forecast);
  const shown = (forecast.readiness === 'early' || forecast.readiness === 'ready') && forecast.state !== null;
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.screenTitle')}</Text>
      {state.due ? (
        <Text style={[type.body, { color: colors.text }]}>{t('balance.cardDue')}</Text>
      ) : state.last ? (
        <Text style={[type.body, { color: colors.text }]}>
          {t('balance.cardLast', {
            score: f.number(Math.round(state.last.score)),
            level: t(`balance.level.${burnoutLevel(state.last.score)}`),
            date: f.shortDate(state.last.day),
          })}
        </Text>
      ) : null}
      {shown && forecast.state !== 'steady' ? (
        <Text style={[type.body, { color: colors.text }]}>{t(`balance.state.${forecast.state}`)}</Text>
      ) : null}
      <DrainedPicker />
      <Button
        kind={state.due ? 'primary' : 'quiet'}
        label={t(state.due ? 'balance.checkStart' : 'balance.open')}
        onPress={() => router.push('/balance')}
      />
    </Card>
  );
}
