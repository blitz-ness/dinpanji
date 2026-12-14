/**
 * The burnout forecast on the Balance screen: where strain stands, the two
 * weeks ahead with the meetings already booked, what pushed it up, and what
 * would change it. It says plainly when it is only an early guess, and stays
 * quiet when it can't beat the person's own average.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  balanceForecast,
  dayInputs,
  EARLY_DAYS,
  FEATURE_GROUP,
  GATE_CHECKS,
  GATE_DAYS,
  WHAT_IFS,
  type BalanceForecast,
  type FeatureGroup,
  type WhatIf,
} from '@/core/balance/model';
import { petRests, SUGGESTION_ROUTE, suggestionsFor } from '@/core/balance/suggest';
import { useAppStore, useBodyOn, useDayLogs, useMoves, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { useBurnoutChecks, useDrained, useWorkDays, useWorkHours } from '@/store/work';

import { Button, Card, Chips } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';

export function useForecast(whatIf: WhatIf = 'none'): BalanceForecast {
  const today = useToday();
  const work = useWorkDays();
  const signals = useSignals();
  const dayLogs = useDayLogs();
  const moves = useMoves();
  const bodyOn = useBodyOn();
  const checks = useBurnoutChecks();
  const drained = useDrained();
  const hours = useWorkHours();
  const days = useMemo(
    () => dayInputs({ work, signals, dayLogs, moves, movesTracked: bodyOn, today }),
    [work, signals, dayLogs, moves, bodyOn, today],
  );
  const ahead = useMemo(() => work.filter((w) => w.day > today), [work, today]);
  return useMemo(
    () => balanceForecast({ days, ahead, checks, drained, today, workDays: hours.days, whatIf }),
    [days, ahead, checks, drained, today, hours.days, whatIf],
  );
}

/** Lets the pet rest with you on a strained or at-risk day; the forecast is the one place that knows. */
export function usePetRest(forecast: BalanceForecast): void {
  const store = useAppStore();
  const today = useToday();
  const shown = forecast.readiness === 'early' || forecast.readiness === 'ready';
  const rests = shown && petRests(forecast.state);
  useEffect(() => {
    const current = store.getValue(VALUES.petRestsOn);
    if (rests && current !== today) store.setValue(VALUES.petRestsOn, today);
    if (!rests && current === today) store.delValue(VALUES.petRestsOn);
  }, [store, today, rests]);
}

function Suggestions({ forecast }: { forecast: BalanceForecast }) {
  const { t } = useTranslation();
  const colors = useColors();
  if (!forecast.state) return null;
  const list = suggestionsFor(forecast.state, forecast.reasons);
  return (
    <View style={styles.list}>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.tryTitle')}</Text>
      {list.map((s) => {
        const route = SUGGESTION_ROUTE[s];
        return (
          <View key={s} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>{t(`balance.try.${s}`)}</Text>
            {route ? <Button kind="quiet" label={t(`balance.tryOpen.${s}`)} onPress={() => router.push(route)} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const MISSING_GROUPS: FeatureGroup[] = ['load', 'recovery', 'support'];

export function ForecastCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const [whatIf, setWhatIf] = useState<WhatIf>('none');
  const base = useForecast('none');
  const changed = useForecast(whatIf);
  usePetRest(base);

  const missing = MISSING_GROUPS.filter((g) =>
    Object.entries(FEATURE_GROUP).every(([feature, group]) => group !== g || base.missing.includes(feature as never)),
  );

  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('balance.forecastTitle')}</Text>
      {base.readiness === 'none' ? (
        <Text style={[type.body, { color: colors.textMuted }]}>
          {t('balance.forecastNone', { days: f.number(base.days), need: f.number(EARLY_DAYS) })}
        </Text>
      ) : base.readiness === 'quiet' ? (
        <Text style={[type.body, { color: colors.textMuted }]}>{t('balance.forecastQuiet')}</Text>
      ) : base.now && base.state ? (
        <View style={styles.list}>
          {base.readiness === 'early' ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {t('balance.forecastEarly', { days: f.number(GATE_DAYS), checks: f.number(GATE_CHECKS) })}
            </Text>
          ) : null}
          <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
            {t(`balance.state.${base.state}`)}
          </Text>
          {base.ahead.length > 0 ? (
            <Text style={[type.body, { color: colors.text }]}>
              {t('balance.forecastAhead', {
                score: f.number(Math.round(base.ahead[base.ahead.length - 1]!.score)),
                chance: f.percent(base.ahead[base.ahead.length - 1]!.high),
              })}
            </Text>
          ) : null}
          {base.reasons.length > 0 ? (
            <Text style={[type.body, { color: colors.text }]}>
              {t('balance.forecastReasons', {
                list: base.reasons.map((r) => `${t(`balance.feature.${r.feature}`)} (${f.percent(r.share)})`).join(', '),
              })}
            </Text>
          ) : null}
          <Suggestions forecast={base} />
          <Chips
            label={t('balance.whatIfTitle')}
            options={WHAT_IFS.map((w) => ({ value: w, label: t(`balance.whatIf.${w}`) }))}
            selected={whatIf === 'none' ? [] : [whatIf]}
            onToggle={(w) => setWhatIf((cur) => (cur === w ? 'none' : w))}
            radio
          />
          {whatIf !== 'none' && changed.ahead.length > 0 ? (
            <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
              {t('balance.whatIfResult', {
                score: f.number(Math.round(changed.ahead[changed.ahead.length - 1]!.score)),
                chance: f.percent(changed.ahead[changed.ahead.length - 1]!.high),
              })}
            </Text>
          ) : null}
        </View>
      ) : null}
      {missing.length > 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('balance.forecastMissing', { list: missing.map((g) => t(`balance.group.${g}`)).join(', ') })}
        </Text>
      ) : null}
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.forecastHow')}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});
