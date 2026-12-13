/**
 * The dopamine reset: a card on Today while one runs (how strong was the
 * pull today, one tap) and the part of the attention screen that starts one.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import {
  cravingCurve,
  dayOfReset,
  easing,
  lastDay,
  MAX_BARRIER,
  RESET_LENGTHS,
  RESET_STIMULI,
  resetOn,
  type Reset,
  type ResetLength,
  type Stimulus,
} from '@/core/reset/reset';
import { useAppStore, useToday } from '@/store/hooks';
import { setCraving, startReset, stopReset, useNotes, useResets } from '@/store/notes';
import { Button, Card, Chips, Choice, Field } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

function Pull({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const store = useAppStore();
  const notes = useNotes();
  const level = notes.find((n) => n.kind === 'craving' && n.day === today)?.tag;
  return (
    <Choice
      label={t('reset.pull')}
      options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: f.number(n) }))}
      value={level ? Number(level) : 0}
      onChange={(n) => setCraving(store, today, n)}
    />
  );
}

/** Day by day, the pull as small bars, so the easing shows. */
function Curve({ reset, today }: { reset: Reset; today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const notes = useNotes();
  const curve = useMemo(() => cravingCurve(reset, notes, today), [reset, notes, today]);
  if (curve.filter((n) => n > 0).length < 2) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('reset.curveA11y')} style={styles.curve}>
      {curve.map((n, i) => (
        <View key={i} style={[styles.bar, { height: 4 + n * 6, backgroundColor: n > 0 ? colors.accent : colors.border }]} />
      ))}
    </View>
  );
}

function stimuliText(t: (k: string) => string, r: Reset) {
  return r.stimuli.map((s) => t(`reset.stimulus.${s}`)).join(', ');
}

/** On Today while a reset runs. */
export function ResetCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const notes = useNotes();
  const reset = resetOn(useResets(), today);
  if (!reset) return null;
  const day = dayOfReset(reset, today);
  const eased = easing(cravingCurve(reset, notes, today));
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {t('reset.cardDay', { day: f.number(day), days: f.number(reset.days), what: stimuliText(t, reset) })}
      </Text>
      <Pull today={today} />
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {eased ? t('reset.eased') : day <= 14 && reset.days > 1 ? t('reset.early') : reset.barrier ? reset.barrier : ''}
      </Text>
      <Button kind="quiet" label={t('reset.open')} onPress={() => router.push('/attention')} />
    </Card>
  );
}

/** On the attention screen: the running reset, or a short form to start one. */
export function ResetSection() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const resets = useResets();
  const running = resetOn(resets, today) ?? resets.find((r) => r.from === addDays(today, 1)) ?? null;
  const [stimuli, setStimuli] = useState<Stimulus[]>([]);
  const [days, setDays] = useState<ResetLength>(7);
  const [barrier, setBarrier] = useState('');
  const [tomorrow, setTomorrow] = useState(false);
  const past = resets
    .filter((r) => lastDay(r) < today)
    .reverse()
    .slice(0, 5);

  if (running) {
    const started = running.from <= today;
    return (
      <Card>
        <Text style={[type.heading, { color: colors.text }]}>
          {started
            ? t('reset.cardDay', { day: f.number(dayOfReset(running, today)), days: f.number(running.days), what: stimuliText(t, running) })
            : t('reset.startsTomorrow', { what: stimuliText(t, running) })}
        </Text>
        {running.barrier ? <Text style={[type.body, { color: colors.text }]}>{running.barrier}</Text> : null}
        {started ? <Pull today={today} /> : null}
        {started ? <Curve reset={running} today={today} /> : null}
        <Button
          kind="quiet"
          label={t('reset.stop')}
          onPress={() =>
            void confirm(t('reset.stopTitle'), t('reset.stopBody'), t('reset.stop'), t('common.cancel')).then((ok) => {
              if (ok) stopReset(store, running.id, today);
            })
          }
        />
      </Card>
    );
  }

  const start = () => {
    if (startReset(store, tomorrow ? addDays(today, 1) : today, days, stimuli, barrier, today)) {
      setStimuli([]);
      setBarrier('');
    }
  };
  return (
    <>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('reset.intro')}</Text>
        <Chips
          label={t('reset.what')}
          options={RESET_STIMULI.map((s) => ({ value: s, label: t(`reset.stimulus.${s}`) }))}
          selected={stimuli}
          onToggle={(s) => setStimuli((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))}
        />
        {stimuli.length > 0 ? (
          <>
            <Choice
              label={t('reset.length')}
              options={RESET_LENGTHS.map((n) => ({ value: n, label: t('reset.days', { count: n, n: f.number(n) }) }))}
              value={days}
              onChange={setDays}
            />
            <Field
              label={t('reset.barrier')}
              hint={t('reset.barrierHint')}
              value={barrier}
              onChangeText={setBarrier}
              maxLength={MAX_BARRIER}
            />
            <Choice
              options={[
                { value: 0, label: t('reset.today') },
                { value: 1, label: t('reset.tomorrow') },
              ]}
              value={tomorrow ? 1 : 0}
              onChange={(v) => setTomorrow(v === 1)}
            />
            <Button kind="primary" label={t('reset.start')} onPress={start} />
          </>
        ) : null}
      </Card>
      {past.map((r) => (
        <Text key={r.id} style={[type.caption, { color: colors.textMuted }]}>
          {t('reset.past', { from: f.shortDate(r.from), to: f.shortDate(lastDay(r)), what: stimuliText(t, r) })}
        </Text>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  curve: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 40, paddingTop: space.xs },
  bar: { width: 6, borderRadius: 2 },
});
