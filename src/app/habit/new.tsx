import { router, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { HABIT_TEMPLATES, templateById, type HabitTemplate } from '@/core/habits/templates';
import { AreaStrings } from '@/i18n/AreaStrings';
import { requestPermission } from '@/reminders/notify';
import { createHabit } from '@/store/actions';
import { useAppStore, useHabitLimit, useHabits, useToday } from '@/store/hooks';
import { Button, Card, Chips, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import type { HabitFormValue } from '@/ui/HabitForm';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

// The form is shared by the new and edit screens; loading it on demand keeps it out of every page's first load.
const HabitForm = lazy(() => import('@/ui/HabitForm').then((m) => ({ default: m.HabitForm })));

function NewHabitBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const habits = useHabits();
  const limit = useHabitLimit();
  const active = habits.filter((h) => !h.archived).length;
  const params = useLocalSearchParams<{ template?: string }>();
  const [template, setTemplate] = useState<HabitTemplate | undefined>(() => templateById(params.template));

  const blank: HabitFormValue = {
    name: '',
    emoji: DEFAULT_EMOJI,
    identity: '',
    cue: '',
    place: '',
    tiny: '',
    reason: '',
    steps: [],
    health: '',
    timeOfDay: 'anytime',
    kind: 'check',
    target: 1,
    unit: '',
    schedule: { type: 'daily' },
    reminders: [],
    startDay: today,
    archived: false,
  };

  const fromTemplate = (tpl: HabitTemplate): HabitFormValue => ({
    ...blank,
    name: t(`templates.${tpl.id}.name`),
    emoji: tpl.emoji,
    identity: t(`templates.${tpl.id}.identity`),
    cue: t(`templates.${tpl.id}.cue`),
    tiny: t(`templates.${tpl.id}.tiny`),
    reason: t(`templates.${tpl.id}.reason`),
    steps: Array.from({ length: tpl.stepCount }, (_, i) => t(`templates.${tpl.id}.step${i + 1}`)),
    timeOfDay: tpl.timeOfDay,
    kind: tpl.kind,
    schedule: tpl.schedule,
    reminders: [tpl.reminder],
  });
  const initial = template ? fromTemplate(template) : blank;

  const save = (value: HabitFormValue) => {
    createHabit(store, value);
    if (value.reminders.length > 0) void requestPermission().catch(() => undefined);
    router.back();
  };

  return (
    <Screen back title={t('builder.newTitle')}>
      {isOverLimit(active, limit) ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('builder.limitTitle', { limit: f.number(limit) })}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('builder.limitBody')}</Text>
          <Button label={t('builder.limitRaise')} onPress={() => router.replace('/prefs/habits')} />
        </Card>
      ) : (
        <>
          {/* One tap on a ready-made habit fills the form below; another tap switches or clears it. */}
          <Chips
            label={t('templates.title')}
            options={HABIT_TEMPLATES.map((tpl) => ({ value: tpl.id, label: `${tpl.emoji} ${t(`templates.${tpl.id}.name`)}` }))}
            selected={template ? [template.id] : []}
            onToggle={(id) => setTemplate(template?.id === id ? undefined : templateById(id))}
          />
          {template ? (
            <Card muted>
              <Text style={[type.caption, { color: colors.textMuted }]}>{t(`templates.${template.id}.about`)}</Text>
              <Button kind="quiet" label={t('templates.blank')} onPress={() => setTemplate(undefined)} />
            </Card>
          ) : (
            <>
              <Button kind="quiet" label={t('templates.packs')} onPress={() => router.push('/profile')} />
              <SectionTitle>{t('templates.own')}</SectionTitle>
            </>
          )}
          <Suspense fallback={null}>
            <HabitForm key={template?.id ?? 'blank'} focusName={false} initial={initial} onSave={save} saveLabel={t('builder.create')} />
          </Suspense>
        </>
      )}
    </Screen>
  );
}

// The ready-made habits' words load with the other optional text, keeping them out of every page's first load.
export default function NewHabitScreen() {
  return (
    <AreaStrings>
      <NewHabitBody />
    </AreaStrings>
  );
}
