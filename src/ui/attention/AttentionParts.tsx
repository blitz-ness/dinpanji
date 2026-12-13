import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  MAX_NOTE_LENGTH,
  offlineLeft,
  PHONE_LIMITS,
  TRIGGERS,
  weekKept,
  type AttentionDay,
  type Trigger,
} from '@/core/attention/attention';
import type { DayKey } from '@/core/dates';
import { addDistraction, setKept, setPhoneLimit } from '@/store/actions';
import { useAppStore, useAttentionDays, useHour } from '@/store/hooks';

import { Button, Chips, Field, Stepper } from '../components';
import { useClock, useDuration, useFormat } from '../format';
import { tick } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** Minutes after midnight, updated each minute. */
export function useMinute(): number {
  const [minute, setMinute] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setMinute(d.getHours() * 60 + d.getMinutes());
    }, 30_000);
    return () => clearInterval(id);
  }, []);
  return minute;
}

/** Today's attention row, if there is one. */
export function useAttentionDay(today: DayKey): AttentionDay | undefined {
  return useAttentionDays().find((d) => d.day === today);
}

/** A line while the offline block is running. */
export function OfflineNow({ day }: { day: AttentionDay | undefined }) {
  const { t } = useTranslation();
  const colors = useColors();
  const clock = useClock();
  const duration = useDuration();
  const minute = useMinute();
  const left = offlineLeft(day, minute);
  if (left === null || !day) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.accent }]}>
      {t('attention.offlineNow', { end: clock(day.offlineStart + day.offlineMinutes), left: duration(left) })}
    </Text>
  );
}

/** The phone-time intention, and in the evening whether it was kept. */
export function Intention({ today, day, always = false }: { today: DayKey; day: AttentionDay | undefined; always?: boolean }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const duration = useDuration();
  const hour = useHour();
  const days = useAttentionDays();
  const limit = day?.phoneLimit ?? 0;
  const kept = day?.kept ?? 0;
  const week = weekKept(days, today);

  if (limit === 0) {
    return <Button label={t('attention.setLimit')} onPress={() => setPhoneLimit(store, today, PHONE_LIMITS.default)} />;
  }
  return (
    <View style={styles.box}>
      <Stepper
        label={t('attention.limit')}
        value={limit}
        onChange={(v) => setPhoneLimit(store, today, v)}
        min={PHONE_LIMITS.min}
        max={PHONE_LIMITS.max}
        step={PHONE_LIMITS.step}
        format={duration}
      />
      {kept === 0 && (always || hour >= 18) ? (
        <View style={styles.box}>
          <Text style={[type.body, { color: colors.text }]}>{t('attention.howWent', { time: duration(limit) })}</Text>
          <View style={styles.row}>
            <Button
              label={t('attention.kept')}
              onPress={() => {
                setKept(store, today, 1);
                tick();
              }}
            />
            <Button kind="quiet" label={t('attention.over')} onPress={() => setKept(store, today, 2)} />
          </View>
        </View>
      ) : null}
      {kept !== 0 ? (
        <Text style={[type.body, { color: kept === 1 ? colors.accent : colors.textMuted }]}>
          {t(kept === 1 ? 'attention.keptNote' : 'attention.overNote')}
        </Text>
      ) : null}
      {week.answered > 1 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('attention.weekKept', { kept: f.number(week.kept), answered: f.number(week.answered) })}
        </Text>
      ) : null}
      {always ? <Button kind="quiet" label={t('attention.noLimit')} onPress={() => setPhoneLimit(store, today, 0)} /> : null}
    </View>
  );
}

/** "Something pulled me away": name the feeling and what you turned from. */
export function PullForm({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const [open, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<Trigger>('bored');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');

  const save = () => {
    addDistraction(store, today, trigger, text, Date.now());
    setText('');
    setOpen(false);
    setNote(t('attention.noted'));
  };

  if (!open) {
    return (
      <View style={styles.box}>
        <Button
          label={t('attention.pulled')}
          onPress={() => {
            setNote('');
            setOpen(true);
          }}
        />
        {note ? (
          <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
            {note}
          </Text>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={[type.heading, { color: colors.text }]}>{t('attention.pulledTitle')}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('attention.pulledHint')}</Text>
      <Chips
        radio
        options={TRIGGERS.map((k) => ({ value: k, label: t(`attention.trigger.${k}`) }))}
        selected={[trigger]}
        onToggle={setTrigger}
      />
      <Field
        label={t('attention.avoiding')}
        value={text}
        onChangeText={setText}
        maxLength={MAX_NOTE_LENGTH}
        placeholder={t('attention.avoidingPlaceholder')}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <View style={styles.row}>
        <Button kind="primary" label={t('attention.save')} onPress={save} />
        <Button kind="quiet" label={t('attention.cancel')} onPress={() => setOpen(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
});
