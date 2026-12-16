import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useValue } from 'tinybase/ui-react';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import {
  DEFAULT_SLEEP_MINUTES,
  MAX_SLEEP_MINUTES,
  MAX_WORD_LENGTH,
  MIN_SLEEP_MINUTES,
  SCALE_MAX,
  SLEEP_STEP_MINUTES,
  needsCompany,
  weekFeel,
  type DayLogField,
} from '@/core/daylog/daylog';
import { healthSupported, healthText, readSleep, requestSleep, sleepGranted } from '@/health/healthConnect';
import { setDayLogField } from '@/store/actions';
import { useAppStore, useDayLogs, usePetSettings } from '@/store/hooks';
import { TABLES, VALUES } from '@/store/rows';

import { Button, Card, Chips, Field, Stepper } from './components';
import { useDuration, useFormat } from './format';
import { celebrate, tick } from './motion';
import { useColors } from './theme';
import { space, type } from './tokens';

const GuessLine = lazy(() => import('./chunk').then((m) => ({ default: m.GuessLine })));
const SleepDebtLine = lazy(() => import('./SleepDebtLine').then((m) => ({ default: m.SleepDebtLine })));

const MOOD_FACES = ['😞', '🙁', '😐', '🙂', '😄'] as const;
const LEVELS = Array.from({ length: SCALE_MAX }, (_, i) => i + 1);

/**
 * The ten-second check-in on Today: mood, energy, last night's sleep and one
 * word. Every tap saves at once. Once mood and energy are in, Done folds it
 * into one line with a Change button.
 */
export function DayLogCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const logs = useDayLogs();
  const pet = usePetSettings();
  const predictOn = useValue(VALUES.predictOff) !== true;
  const sleepText = useDuration();
  const log = logs.find((l) => l.day === today) ?? { day: today, mood: 0, energy: 0, sleep: 0, word: '' };
  const week = useMemo(() => weekFeel(logs, today), [logs, today]);
  const company = useMemo(() => needsCompany(logs, today), [logs, today]);
  const complete = log.mood > 0 && log.energy > 0;
  // Open until you press Done, so finishing mood and energy doesn't hide sleep and the word.
  const [open, setOpen] = useState(!complete);
  const [word, setWord] = useState(log.word);
  const [sleepNote, setSleepNote] = useState<'none' | 'denied' | null>(null);

  // Once sleep may be read, last night's fills in by itself, but never over a number you typed.
  useEffect(() => {
    const typed = () => (store.getCell(TABLES.daylog, today, 'sleep') ?? 0) !== 0;
    if (!healthSupported) return;
    let live = true;
    void (async () => {
      if (typed() || !(await sleepGranted())) return;
      const minutes = (await readSleep([today])).get(today) ?? 0;
      if (live && minutes > 0 && !typed()) setDayLogField(store, today, 'sleep', minutes);
    })();
    return () => {
      live = false;
    };
  }, [store, today]);

  const fillSleep = async () => {
    setSleepNote(null);
    if (!(await requestSleep())) {
      setSleepNote('denied');
      return;
    }
    const minutes = (await readSleep([today])).get(today) ?? 0;
    if (minutes > 0) set('sleep', minutes);
    else setSleepNote('none');
  };

  const set = (field: DayLogField, value: number | string) => {
    setDayLogField(store, today, field, value);
    tick();
  };
  const toggle = (field: 'mood' | 'energy', value: number) => {
    const other = field === 'mood' ? log.energy : log.mood;
    if (log[field] === 0 && other > 0) celebrate({ kind: 'done', emoji: '😊', name: t('daylog.doneTitle') });
    set(field, log[field] === value ? 0 : value);
  };

  const kindLine = company
    ? pet.hidden
      ? t('daylog.companyCalm')
      : t('daylog.company', { name: pet.name || t('pet.defaultName') })
    : null;
  const weekLine =
    week.days >= 2
      ? [
          week.mood !== null ? t('daylog.weekMood', { n: f.number(Math.round(week.mood * 10) / 10) }) : null,
          week.energy !== null ? t('daylog.weekEnergy', { n: f.number(Math.round(week.energy * 10) / 10) }) : null,
          week.sleep !== null ? t('daylog.weekSleep', { time: sleepText(Math.round(week.sleep / 10) * 10) }) : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : '';

  if (!open) {
    const parts = [
      `${MOOD_FACES[log.mood - 1]} ${t(`daylog.mood.${log.mood}`)}`,
      t('daylog.energyShort', { n: f.number(log.energy) }),
      log.sleep > 0 ? t('daylog.sleepShort', { time: sleepText(log.sleep) }) : null,
      log.word ? `“${log.word}”` : null,
    ].filter(Boolean);
    return (
      <Card muted>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('daylog.doneTitle')}</Text>
        <Text style={[type.body, { color: colors.text }]}>{parts.join(' · ')}</Text>
        {kindLine ? <Text style={[type.body, { color: colors.accent }]}>{kindLine}</Text> : null}
        {weekLine ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('daylog.week', { values: weekLine })}</Text> : null}
        <Suspense fallback={null}>
          <SleepDebtLine />
        </Suspense>
        <View style={styles.buttons}>
          <Button
            kind="quiet"
            label={t('daylog.change')}
            onPress={() => {
              setWord(log.word);
              setOpen(true);
            }}
          />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <Text accessibilityRole="header" style={[type.heading, { color: colors.text }]}>
        {t('daylog.title')}
      </Text>
      {predictOn && (log.mood === 0 || log.energy === 0) ? (
        <Suspense fallback={null}>
          <GuessLine today={today} log={log} />
        </Suspense>
      ) : null}
      <Chips
        label={t('daylog.moodLabel')}
        radio
        options={LEVELS.map((n) => ({
          value: n,
          emoji: MOOD_FACES[n - 1],
          label: '',
          accessibilityLabel: t(`daylog.mood.${n}`),
        }))}
        selected={log.mood > 0 ? [log.mood] : []}
        onToggle={(n) => toggle('mood', n)}
      />
      <Chips
        label={t('daylog.energyLabel')}
        radio
        options={LEVELS.map((n) => ({
          value: n,
          label: f.number(n),
          accessibilityLabel: t('daylog.energyA11y', { n: f.number(n), max: f.number(SCALE_MAX) }),
        }))}
        selected={log.energy > 0 ? [log.energy] : []}
        onToggle={(n) => toggle('energy', n)}
      />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('daylog.energyScale')}</Text>
      {log.sleep > 0 ? (
        <View style={styles.sleep}>
          <Stepper
            label={t('daylog.sleepLabel')}
            value={log.sleep}
            min={MIN_SLEEP_MINUTES}
            max={MAX_SLEEP_MINUTES}
            step={SLEEP_STEP_MINUTES}
            format={sleepText}
            onChange={(v) => set('sleep', v)}
          />
          <Button kind="quiet" label={t('daylog.sleepClear')} onPress={() => set('sleep', 0)} />
        </View>
      ) : (
        <View style={styles.buttons}>
          <Button label={t('daylog.sleepAdd')} onPress={() => set('sleep', DEFAULT_SLEEP_MINUTES)} />
          {healthSupported ? (
            <Button
              kind="quiet"
              label={t('daylog.sleepFromHealth', { store: t(`${healthText}.title`) })}
              onPress={() => void fillSleep()}
            />
          ) : null}
        </View>
      )}
      {sleepNote && log.sleep === 0 ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
          {sleepNote === 'none' ? t('daylog.sleepNone', { store: t(`${healthText}.title`) }) : t(`${healthText}.denied`)}
        </Text>
      ) : null}
      <Field
        label={t('daylog.wordLabel')}
        hint={t('daylog.wordHint')}
        value={word}
        maxLength={MAX_WORD_LENGTH}
        onChangeText={setWord}
        onBlur={() => set('word', word)}
        returnKeyType="done"
        onSubmitEditing={() => set('word', word)}
      />
      {kindLine ? <Text style={[type.body, { color: colors.accent }]}>{kindLine}</Text> : null}
      {complete ? (
        <Button
          kind="primary"
          label={t('daylog.done')}
          onPress={() => {
            set('word', word);
            setOpen(false);
          }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  sleep: { gap: space.sm },
});
