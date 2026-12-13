/**
 * What the on-phone models say on Today: a calm word about the one habit most
 * likely to slip today, and the one-tap guess that opens the daily check-in.
 * Both stay silent until their model has proved itself on your own history,
 * and both can be turned off in the profile.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import type { DayKey } from '@/core/dates';
import { SCALE_MAX, type DayLog } from '@/core/daylog/daylog';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { guessToday, type DayGuess } from '@/core/predict/dayGuess';
import { atRiskToday, trainSlipModel, type SlipInput, type SlipModel } from '@/core/predict/slip';
import { checkInTiny, setDayLogField } from '@/store/actions';
import { useAppStore, useDayLogs, useDeviceId, useHabits, useLogs, usePausedDays } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Button, Card } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

let cached: { key: string; model: SlipModel | null } | null = null;

/** Trains at most once a day (and again when the habits change), since training only looks at past days. */
function slipModel(input: SlipInput): SlipModel | null {
  const key = `${input.today}|${input.habits.map((h) => `${h.id}:${JSON.stringify(h.schedule)}`).join(',')}|${input.dayLogs.length}`;
  if (cached?.key !== key) cached = { key, model: trainSlipModel(input) };
  return cached.model;
}

export function SlipCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const habits = useHabits();
  const logs = useLogs();
  const dayLogs = useDayLogs();
  const paused = usePausedDays();
  const sleepNeed = sleepNeedFromText(useValue(VALUES.persona));
  const [hidden, setHidden] = useState(false);
  const input = useMemo<SlipInput>(
    () => ({ habits, logs, dayLogs, paused, sleepNeed, today }),
    [habits, logs, dayLogs, paused, sleepNeed, today],
  );
  const risk = useMemo(() => atRiskToday(input, slipModel(input)), [input]);
  const habit = risk ? habits.find((h) => h.id === risk.habitId) : undefined;
  if (hidden || !risk || !habit) return null;
  const why = risk.reasons.map((r) => t(`predict.reason.${r}`, { day: f.weekdayName(risk.weekday) })).join(' ');
  return (
    <Card muted>
      <Text style={[type.body, { color: colors.text }]}>{t('predict.slip', { name: `${habit.emoji} ${habit.name}` })}</Text>
      {why ? <Text style={[type.caption, { color: colors.textMuted }]}>{why}</Text> : null}
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {habit.tiny ? t('predict.tiny', { tiny: habit.tiny }) : t('predict.small')}
      </Text>
      <View style={styles.row}>
        {habit.tiny ? (
          <Button
            label={t('predict.doTiny')}
            onPress={() => {
              checkInTiny(store, habit.id, today, device, Date.now());
              tick();
            }}
          />
        ) : null}
        <Button kind="quiet" label={t('predict.notNow')} onPress={() => setHidden(true)} />
      </View>
    </Card>
  );
}

/** The guess at the top of the open check-in; one tap fills in what is still empty. */
export function GuessLine({ today, log }: { today: DayKey; log: DayLog }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const logs = useLogs();
  const dayLogs = useDayLogs();
  const sleepNeed = sleepNeedFromText(useValue(VALUES.persona));
  // Guess once per opening, from what was known before you started answering.
  const [guess] = useState(() => {
    const input = { dayLogs, habits, logs, sleepNeed, sleepToday: log.sleep, today };
    return { energy: guessToday(input, 'energy'), mood: guessToday(input, 'mood') };
  });
  const energy: DayGuess | null = log.energy === 0 ? guess.energy : null;
  const mood: DayGuess | null = log.mood === 0 ? guess.mood : null;
  if (!energy && !mood) return null;
  const parts = [
    mood ? t('predict.guessMood', { mood: t(`daylog.mood.${mood.value}`).toLowerCase() }) : null,
    energy ? t('predict.guessEnergy', { n: f.number(energy.value), max: f.number(SCALE_MAX) }) : null,
  ].filter(Boolean);
  const reason = energy?.reason ?? mood?.reason;
  return (
    <View style={[styles.guess, { borderColor: colors.border }]}>
      <Text style={[type.body, { color: colors.text }]}>{t('predict.guess', { parts: parts.join(', ') })}</Text>
      {reason ? <Text style={[type.caption, { color: colors.textMuted }]}>{t(`predict.why.${reason}`)}</Text> : null}
      <View style={styles.row}>
        <Button
          label={t('predict.right')}
          onPress={() => {
            store.transaction(() => {
              if (mood) setDayLogField(store, today, 'mood', mood.value);
              if (energy) setDayLogField(store, today, 'energy', energy.value);
            });
            tick();
          }}
        />
      </View>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('predict.change')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  guess: { gap: space.xs, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: space.md },
});
