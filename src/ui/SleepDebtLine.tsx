/**
 * Sleep debt in the daily check-in, once three nights are logged. Under five
 * hours it says calmly that you're in a good range; above, it gives the hours
 * and one way to pay them back. The need comes from the profile.
 */
import { useTranslation } from 'react-i18next';
import { useValue } from 'tinybase/ui-react';
import { Text } from 'react-native';

import { DEBT_HEAVY_MINUTES, DEBT_TARGET_MINUTES, napStillHelps, sleepDebt } from '@/core/daylog/sleepDebt';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { useDayLogs, useHour, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { useDuration } from './format';
import { useColors } from './theme';
import { type } from './tokens';

/** The current debt in minutes, or null when too few nights are logged. */
function useSleepDebt(): number | null {
  const logs = useDayLogs();
  const today = useToday();
  const need = sleepNeedFromText(useValue(VALUES.persona));
  return sleepDebt(logs, today, need)?.minutes ?? null;
}

export function SleepDebtLine() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const hour = useHour();
  const debt = useSleepDebt();
  if (debt === null) return null;
  if (debt <= DEBT_TARGET_MINUTES) {
    return <Text style={[type.caption, { color: colors.textMuted }]}>{t('daylog.debtOk')}</Text>;
  }
  return (
    <>
      <Text style={[type.body, { color: colors.text }]}>{t('daylog.debt', { time: duration(debt) })}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {napStillHelps(hour) ? `${t('daylog.debtTip')} ${t('daylog.napTip')}` : t('daylog.debtTip')}
      </Text>
    </>
  );
}

/** On the focus screen: a calm note when the debt is heavy and the block is long. */
export function ShortOnSleep({ minutes }: { minutes: number }) {
  const { t } = useTranslation();
  const colors = useColors();
  const debt = useSleepDebt();
  if ((debt ?? 0) < DEBT_HEAVY_MINUTES || minutes <= 25) return null;
  return <Text style={[type.caption, { color: colors.textMuted }]}>{t('focus.shortOnSleep')}</Text>;
}

/** On the energy card: the peaks may feel lower while the debt is heavy. */
export function EnergyDebtNote() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const debt = useSleepDebt();
  if (debt === null || debt < DEBT_HEAVY_MINUTES) return null;
  return <Text style={[type.caption, { color: colors.textMuted }]}>{t('energy.debt', { time: duration(debt) })}</Text>;
}
