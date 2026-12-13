/**
 * What the on-phone models say on Today: a calm word about the one habit most
 * likely to slip today, and the one-tap guess that opens the daily check-in.
 * Both stay silent until their model has proved itself on your own history,
 * and both can be turned off in the profile.
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { generate } from '@/ai/onDeviceAi';
import type { DayKey } from '@/core/dates';
import { SCALE_MAX, type DayLog } from '@/core/daylog/daylog';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { cleanAiText, slipPrompt, type SlipFacts } from '@/core/predict/aiWording';
import { guessToday, type DayGuess } from '@/core/predict/dayGuess';
import { SHARED } from '@/core/predict/shared';
import { atRiskToday, slipModelFor, type SlipInput, type SlipModel } from '@/core/predict/slip';
import { checkInTiny, setDayLogField } from '@/store/actions';
import { useAppStore, useDayLogs, useDeviceId, useHabits, useLogs, usePausedDays } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { Button, Card } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

let cached: { key: string; model: SlipModel | null } | null = null;

/** Trains at most once a day (and again when the habits change), since training only looks at past days. */
function slipModel(input: SlipInput): SlipModel | null {
  const key = `${input.today}|${input.habits.map((h) => `${h.id}:${JSON.stringify(h.schedule)}`).join(',')}|${input.dayLogs.length}|${input.signals?.length ?? 0}`;
  if (cached?.key !== key) cached = { key, model: slipModelFor(input) };
  return cached.model;
}

const aiCache = new Map<string, string | null>();

/** One line from the phone's own model, or null to use the app's words. Asked once per set of facts. */
function useAiWording(facts: SlipFacts | null): string | null {
  const key = facts ? JSON.stringify(facts) : '';
  const [answer, setAnswer] = useState<{ key: string; line: string | null } | null>(null);
  useEffect(() => {
    if (!facts || aiCache.has(key)) return;
    let live = true;
    void generate(slipPrompt(facts))
      .then(cleanAiText)
      .catch(() => null)
      .then((line) => {
        aiCache.set(key, line);
        if (live) setAnswer({ key, line });
      });
    return () => {
      live = false;
    };
    // The key stands for the facts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!facts) return null;
  return answer?.key === key ? answer.line : (aiCache.get(key) ?? null);
}

export function SlipCard({ today }: { today: DayKey }) {
  const { t, i18n } = useTranslation();
  const aiOn = useValue(VALUES.aiOn) === true;
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const habits = useHabits();
  const logs = useLogs();
  const dayLogs = useDayLogs();
  const paused = usePausedDays();
  const signals = useSignals();
  const sleepNeed = sleepNeedFromText(useValue(VALUES.persona));
  const [hidden, setHidden] = useState(false);
  const input = useMemo<SlipInput>(
    () => ({ habits, logs, dayLogs, paused, sleepNeed, signals, today }),
    [habits, logs, dayLogs, paused, sleepNeed, signals, today],
  );
  const risk = useMemo(() => atRiskToday(input, slipModel(input)), [input]);
  const habit = risk ? habits.find((h) => h.id === risk.habitId) : undefined;
  const why = risk ? risk.reasons.map((r) => t(`predict.reason.${r}`, { day: f.weekdayName(risk.weekday) })).join(' ') : '';
  const aiText = useAiWording(
    aiOn && i18n.language.startsWith('en') && habit ? { name: habit.name, reasons: why ? [why] : [], tiny: habit.tiny } : null,
  );
  if (hidden || !risk || !habit) return null;
  return (
    <Card muted>
      <Text style={[type.body, { color: colors.text }]}>{t('predict.slip', { name: `${habit.emoji} ${habit.name}` })}</Text>
      {aiText ? (
        <>
          <Text style={[type.body, { color: colors.text }]}>{aiText}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('predict.byAi')}</Text>
        </>
      ) : (
        <>
          {why ? <Text style={[type.caption, { color: colors.textMuted }]}>{why}</Text> : null}
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {habit.tiny ? t('predict.tiny', { tiny: habit.tiny }) : t('predict.small')}
          </Text>
        </>
      )}
      {risk.research ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {SHARED?.slip ? t('predict.fromShared', { people: SHARED.people }) : t('predict.fromResearch')}
        </Text>
      ) : null}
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
  const signals = useSignals();
  const sleepNeed = sleepNeedFromText(useValue(VALUES.persona));
  // Guess once per opening, from what was known before you started answering.
  const [guess] = useState(() => {
    const input = { dayLogs, habits, logs, sleepNeed, signals, sleepToday: log.sleep, today };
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
