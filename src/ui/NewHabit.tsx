import { router } from 'expo-router';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { firstHabits } from '@/core/habits/packs';
import { HABIT_TEMPLATES, type HabitTemplate } from '@/core/habits/templates';
import { AreaStrings } from '@/i18n/AreaStrings';
import { requestPermission } from '@/reminders/notify';
import { createHabit } from '@/store/actions';
import { useAppStore, useHabitLimit, useHabits, useToday } from '@/store/hooks';
import { usePersona } from '@/store/persona';
import { Button, Card, Chips, Screen } from '@/ui/components';
import { useFormat } from '@/ui/format';
import type { HabitFormValue } from '@/ui/HabitForm';
import { IdeaMap } from '@/ui/IdeaMap';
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
  const persona = usePersona();
  const [picked, setPicked] = useState<string | null>(null);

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
  // Ideas for the person's goals first, then the ready-made ones, without any they already have.
  const have = new Set(habits.filter((h) => !h.archived).map((h) => h.name));
  const goalIdeas = (persona?.goals ?? []).flatMap((g) => firstHabits(g, persona!, t, today));
  const ideas = [...goalIdeas, ...HABIT_TEMPLATES.map(fromTemplate)].filter(
    (h, i, all) => !have.has(h.name) && all.findIndex((x) => x.name === h.name) === i,
  );
  const initial = ideas.find((h) => h.name === picked) ?? blank;

  const save = (value: HabitFormValue) => {
    createHabit(store, value);
    if (value.reminders.length > 0) void requestPermission().catch(() => undefined);
    router.back();
  };

  return (
    <Screen back title={t('builder.newTitle')} scene="habit" say={t('scene.habit')}>
      {isOverLimit(active, limit) ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('builder.limitTitle', { limit: f.number(limit) })}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('builder.limitBody')}</Text>
          <Button label={t('builder.limitRaise')} onPress={() => router.replace('/prefs/habits')} />
        </Card>
      ) : (
        <>
          {/* One tap on an idea fills the form below; another tap switches or clears it. */}
          {ideas.length > 0 ? (
            <Chips
              scroll
              label={t('templates.title')}
              options={ideas.map((h) => ({ value: h.name, emoji: h.emoji, label: h.name }))}
              selected={picked ? [picked] : []}
              onToggle={(name) => setPicked(picked === name ? null : name)}
            />
          ) : null}
          {ideas.length > 1 ? <IdeaMap ideas={ideas.slice(0, 5)} onPick={setPicked} /> : null}
          <Suspense fallback={null}>
            <HabitForm key={picked ?? 'blank'} focusName={false} initial={initial} onSave={save} saveLabel={t('builder.create')} />
          </Suspense>
        </>
      )}
    </Screen>
  );
}

/** A new habit, with ideas to start from. Their words load with the other optional text. */
export function NewHabit() {
  return (
    <AreaStrings>
      <NewHabitBody />
    </AreaStrings>
  );
}
