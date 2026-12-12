import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { requestPermission } from '@/reminders/notify';
import { createHabit } from '@/store/actions';
import { useAppStore, useHabitLimit, useHabits, useToday } from '@/store/hooks';
import { Button, Card, Screen } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { HabitForm, type HabitFormValue } from '@/ui/HabitForm';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export default function NewHabitScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const habits = useHabits();
  const limit = useHabitLimit();
  const active = habits.filter((h) => !h.archived).length;

  const initial: HabitFormValue = {
    name: '',
    emoji: DEFAULT_EMOJI,
    identity: '',
    cue: '',
    place: '',
    tiny: '',
    reason: '',
    timeOfDay: 'anytime',
    kind: 'check',
    target: 1,
    unit: '',
    schedule: { type: 'daily' },
    reminders: [],
    startDay: today,
    archived: false,
  };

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
          <Button label={t('builder.limitRaise')} onPress={() => router.replace('/settings')} />
        </Card>
      ) : (
        <HabitForm initial={initial} onSave={save} saveLabel={t('builder.create')} />
      )}
    </Screen>
  );
}
