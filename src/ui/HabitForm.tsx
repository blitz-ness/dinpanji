import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_NAME_LENGTH, MAX_REMINDERS, MAX_STEPS, MAX_TEXT_LENGTH, parseReminderTime, validateDraft } from '@/core/habits/habit';
import { cleanSteps } from '@/core/habits/routine';
import { HEALTH_KIND, healthFor, type HealthSource } from '@/core/health/health';
import { healthStatus, healthSupported, healthText, requestHealth } from '@/health/healthConnect';
import { HABIT_KINDS, TIMES_OF_DAY, type Habit, type HabitKind, type Schedule } from '@/core/habits/types';

import { Button, Card, Chips, Choice, Field, SectionTitle, Stepper } from './components';
import { useFormat } from './format';
import { useColors } from './theme';
import { Fold } from './today/Fold';
import { radius, space, type } from './tokens';
import { ICON_GROUPS } from '@/ui/icons/choices';
import { Emblem } from '@/ui/icons/Emblem';

export type HabitFormValue = Omit<Habit, 'id' | 'order'>;

const SCHEDULE_TYPES: Schedule['type'][] = ['daily', 'weekdays', 'perWeek', 'perMonth', 'everyNDays'];

function scheduleFor(type: Schedule['type'], current: Schedule): Schedule {
  if (current.type === type) return current;
  switch (type) {
    case 'daily':
      return { type: 'daily' };
    case 'weekdays':
      return { type: 'weekdays', days: [1, 2, 3, 4, 5] };
    case 'perWeek':
      return { type: 'perWeek', times: 3 };
    case 'perMonth':
      return { type: 'perMonth', times: 10 };
    case 'everyNDays':
      return { type: 'everyNDays', days: 2 };
  }
}

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

type Format = ReturnType<typeof useFormat>;

/** The days, the time of day and the reminders on one line, like "Every day · Morning · 08:00". */
function whenText(value: HabitFormValue, t: TFunction, f: Format): string {
  const s = value.schedule;
  const days =
    s.type === 'daily'
      ? t('schedule.daily')
      : s.type === 'weekdays'
        ? s.days.map(f.weekdayName).join(', ')
        : s.type === 'everyNDays'
          ? t('form.everyNDays', { n: f.number(s.days) })
          : t(`form.${s.type}`, { count: s.times, n: f.number(s.times) });
  const times = value.reminders.map((r) => {
    const { hour, minute } = parseReminderTime(r);
    return f.time(hour, minute);
  });
  return [days, t(`time.${value.timeOfDay}`), ...times].join(' · ');
}

export function HabitForm({
  initial,
  onSave,
  saveLabel,
  focusName = true,
}: {
  initial: HabitFormValue;
  onSave: (value: HabitFormValue) => void;
  saveLabel: string;
  /** Put the cursor in the name field when it is empty. */
  focusName?: boolean;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const [value, setValue] = useState<HabitFormValue>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [showIcons, setShowIcons] = useState(false);
  const set = <K extends keyof HabitFormValue>(key: K, v: HabitFormValue[K]) => setValue((prev) => ({ ...prev, [key]: v }));

  const problems = validateDraft(value);
  const nameError = showErrors && problems.some((p) => p.field === 'name') ? t('builder.nameRequired') : undefined;

  const [healthNote, setHealthNote] = useState('');
  const linkable = (Object.keys(HEALTH_KIND) as HealthSource[]).find((s) => HEALTH_KIND[s] === value.kind);

  const toggleHealth = async (source: HealthSource) => {
    setHealthNote('');
    if (value.health === source) {
      set('health', '');
      return;
    }
    const status = await healthStatus();
    if (status !== 'ready') {
      setHealthNote(t(status === 'needsUpdate' ? `${healthText}.needsUpdate` : `${healthText}.unavailable`));
      return;
    }
    const granted = await requestHealth([source]);
    if (!granted.includes(source)) {
      setHealthNote(t(`${healthText}.denied`));
      return;
    }
    setValue((prev) => ({
      ...prev,
      health: source,
      target: source === 'steps' && prev.target < 500 ? 8000 : prev.target,
      unit: source === 'steps' && !prev.unit ? t('health.stepsUnit') : prev.unit,
    }));
  };

  const setKind = (kind: HabitKind) =>
    setValue((prev) => ({
      ...prev,
      kind,
      health: healthFor(kind, prev.health),
      target:
        kind === 'count'
          ? prev.kind === 'count'
            ? prev.target
            : 8
          : kind === 'minutes'
            ? prev.kind === 'minutes'
              ? prev.target
              : 20
            : 1,
    }));

  const setReminder = (index: number, hour: number, minute: number) =>
    set(
      'reminders',
      value.reminders.map((r, i) => (i === index ? `${pad(hour)}:${pad(minute)}` : r)),
    );

  const save = () => {
    if (problems.length > 0) {
      setShowErrors(true);
      return;
    }
    onSave({ ...value, name: value.name.trim(), reminders: [...new Set(value.reminders)].sort(), steps: cleanSteps(value.steps) });
  };

  const s = value.schedule;

  return (
    <View style={styles.form}>
      <Card>
        <View style={styles.name}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('form.icon', { emoji: value.emoji })}
            accessibilityState={{ expanded: showIcons }}
            onPress={() => setShowIcons((v) => !v)}
            style={[styles.icon, { backgroundColor: colors.warmSoft }]}
          >
            <Emblem emoji={value.emoji} size={36} />
          </Pressable>
          <View style={styles.grow}>
            <Field
              label={t('builder.name')}
              placeholder={t('builder.namePlaceholder')}
              value={value.name}
              onChangeText={(v) => set('name', v)}
              maxLength={MAX_NAME_LENGTH}
              error={nameError}
              autoFocus={focusName && !initial.name}
            />
          </View>
        </View>
        {showIcons
          ? ICON_GROUPS.map((g) => (
              <Chips
                key={g.id}
                label={t(`form.icons.${g.id}`)}
                options={g.emojis.map((e) => ({ value: e, emoji: e, label: '', accessibilityLabel: e }))}
                selected={[value.emoji]}
                onToggle={(e) => {
                  set('emoji', e);
                  setShowIcons(false);
                }}
                radio
              />
            ))
          : null}
      </Card>

      <Card>
        <Fold label={t('builder.when')} detail={whenText(value, t, f)}>
          <Choice
            options={SCHEDULE_TYPES.map((type) => ({ value: type, label: t(`schedule.${type}`) }))}
            value={s.type}
            onChange={(type) => set('schedule', scheduleFor(type, s))}
          />
          {s.type === 'weekdays' ? (
            <Chips
              label={t('builder.whichDays')}
              options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: f.weekdayName(d) }))}
              selected={s.days}
              onToggle={(d) => {
                const days = s.days.includes(d) ? s.days.filter((x) => x !== d) : [...s.days, d].sort();
                if (days.length > 0) set('schedule', { type: 'weekdays', days });
              }}
            />
          ) : null}
          {s.type === 'perWeek' ? (
            <Stepper
              label={t('builder.timesPerWeek')}
              value={s.times}
              min={1}
              max={7}
              onChange={(times) => set('schedule', { type: 'perWeek', times })}
              format={f.number}
            />
          ) : null}
          {s.type === 'perMonth' ? (
            <Stepper
              label={t('builder.timesPerMonth')}
              value={s.times}
              min={1}
              max={30}
              onChange={(times) => set('schedule', { type: 'perMonth', times })}
              format={f.number}
            />
          ) : null}
          {s.type === 'everyNDays' ? (
            <Stepper
              label={t('builder.everyNDays')}
              value={s.days}
              min={2}
              max={30}
              onChange={(days) => set('schedule', { type: 'everyNDays', days })}
              format={f.number}
            />
          ) : null}
          <Choice
            label={t('builder.timeOfDay')}
            options={TIMES_OF_DAY.map((tod) => ({ value: tod, label: t(`time.${tod}`) }))}
            value={value.timeOfDay}
            onChange={(v) => set('timeOfDay', v)}
          />
          <Text style={[type.label, { color: colors.textMuted }]}>{t('builder.reminders')}</Text>
          {value.reminders.length === 0 ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('builder.noReminders')}</Text>
          ) : null}
          {value.reminders.map((r, i) => {
            const { hour, minute } = parseReminderTime(r);
            return (
              <View key={i} style={styles.reminder}>
                <View style={styles.reminderSteppers}>
                  <Stepper
                    label={t('builder.hour')}
                    value={hour}
                    min={0}
                    max={23}
                    onChange={(h) => setReminder(i, h, minute)}
                    format={(n) => f.number(n)}
                  />
                  <Stepper
                    label={t('builder.minute')}
                    value={minute}
                    min={0}
                    max={55}
                    step={5}
                    onChange={(m) => setReminder(i, hour, m)}
                    format={(n) => f.time(0, n).slice(-2)}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('builder.removeReminder', { time: f.time(hour, minute) })}
                  onPress={() =>
                    set(
                      'reminders',
                      value.reminders.filter((_, j) => j !== i),
                    )
                  }
                  style={styles.remove}
                >
                  <Text style={[type.body, { color: colors.danger }]}>{t('common.remove')}</Text>
                </Pressable>
              </View>
            );
          })}
          {value.reminders.length < MAX_REMINDERS ? (
            <Button
              label={t('builder.addReminder')}
              onPress={() =>
                set('reminders', [
                  ...value.reminders,
                  value.timeOfDay === 'evening' ? '20:00' : value.timeOfDay === 'afternoon' ? '14:00' : '08:00',
                ])
              }
            />
          ) : null}
        </Fold>
      </Card>

      <Button kind="primary" label={saveLabel} onPress={save} />

      <Fold label={t('form.more')}>
        <Card>
          <Choice
            label={t('builder.kind')}
            options={HABIT_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
            value={value.kind}
            onChange={setKind}
          />
          {value.kind === 'count' ? (
            <>
              <Stepper
                label={t('builder.target')}
                value={value.target}
                min={value.health === 'steps' ? 500 : 1}
                max={value.health === 'steps' ? 10_000 : 100}
                step={value.health === 'steps' ? 500 : 1}
                onChange={(v) => set('target', v)}
                format={f.number}
              />
              <Field
                label={t('builder.unit')}
                placeholder={t('builder.unitPlaceholder')}
                value={value.unit}
                onChangeText={(v) => set('unit', v)}
                maxLength={24}
              />
            </>
          ) : null}
          {value.kind === 'minutes' ? (
            <Stepper
              label={t('builder.minutes')}
              value={value.target}
              min={5}
              max={600}
              step={5}
              onChange={(v) => set('target', v)}
              format={f.number}
            />
          ) : null}
          {healthSupported && linkable ? (
            <>
              <Chips
                label={t(`${healthText}.title`)}
                options={[{ value: linkable, label: t(`health.link.${linkable}`) }]}
                selected={value.health ? [value.health] : []}
                onToggle={(s) => void toggleHealth(s)}
              />
              <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
                {healthNote || t(value.health ? `${healthText}.linkedHint` : `${healthText}.hint`)}
              </Text>
            </>
          ) : null}
          {value.kind === 'avoid' ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('builder.avoidHint')}</Text> : null}
        </Card>

        <SectionTitle>{t('builder.obvious')}</SectionTitle>
        <Card>
          <Field
            label={t('builder.identity')}
            placeholder={t('builder.identityPlaceholder')}
            value={value.identity}
            onChangeText={(v) => set('identity', v)}
            maxLength={MAX_TEXT_LENGTH}
            hint={t('builder.identityHint')}
          />
          <Field
            label={t('builder.cue')}
            placeholder={t('builder.cuePlaceholder')}
            value={value.cue}
            onChangeText={(v) => set('cue', v)}
            maxLength={MAX_TEXT_LENGTH}
            hint={t('builder.cueHint')}
          />
          <Field
            label={t('builder.place')}
            placeholder={t('builder.placePlaceholder')}
            value={value.place}
            onChangeText={(v) => set('place', v)}
            maxLength={MAX_TEXT_LENGTH}
          />
        </Card>

        <SectionTitle>{t('builder.easy')}</SectionTitle>
        <Card>
          <Field
            label={t('builder.tiny')}
            placeholder={t('builder.tinyPlaceholder')}
            value={value.tiny}
            onChangeText={(v) => set('tiny', v)}
            maxLength={MAX_TEXT_LENGTH}
            hint={t('builder.tinyHint')}
          />
        </Card>

        <SectionTitle>{t('builder.steps')}</SectionTitle>
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('builder.stepsHint')}</Text>
          {value.steps.map((step, i) => (
            <View key={i} style={styles.step}>
              <Field
                label={t('builder.stepLabel', { n: f.number(i + 1) })}
                value={step}
                onChangeText={(v) =>
                  set(
                    'steps',
                    value.steps.map((x, j) => (j === i ? v : x)),
                  )
                }
                maxLength={MAX_TEXT_LENGTH}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('builder.removeStep', { n: f.number(i + 1) })}
                onPress={() =>
                  set(
                    'steps',
                    value.steps.filter((_, j) => j !== i),
                  )
                }
                style={styles.remove}
              >
                <Text style={[type.body, { color: colors.danger }]}>{t('common.remove')}</Text>
              </Pressable>
            </View>
          ))}
          {value.steps.length < MAX_STEPS ? (
            <Button label={t('builder.addStep')} onPress={() => set('steps', [...value.steps, ''])} />
          ) : null}
        </Card>

        <SectionTitle>{t('builder.attractive')}</SectionTitle>
        <Card>
          <Field
            label={t('builder.reason')}
            placeholder={t('builder.reasonPlaceholder')}
            value={value.reason}
            onChangeText={(v) => set('reason', v)}
            maxLength={MAX_TEXT_LENGTH}
            multiline
          />
        </Card>
        <Button kind="primary" label={saveLabel} onPress={save} />
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  name: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  reminder: { gap: space.sm },
  step: { gap: space.xs },
  reminderSteppers: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  remove: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
