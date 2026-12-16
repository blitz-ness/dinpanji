import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { supported as remindersSupported } from '@/reminders/notify';
import { setHabitLimit } from '@/store/actions';
import { useAppStore, useHabitLimit } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Card, MenuRow, Screen, SectionTitle, Stepper, Toggle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

// Shares a chunk with the reminder scheduler, so the learner's code never loads for web visitors.
const LearnedReminders = lazy(() => import('@/reminders/chunk').then((m) => ({ default: m.LearnedReminders })));

export default function HabitPrefs() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const limit = useHabitLimit();
  const learnOn = useValue(VALUES.learnRemindersOff) !== true;
  return (
    <Screen back title={t('settings.habits')}>
      <Card>
        <Stepper
          label={t('settings.limit')}
          value={limit}
          min={1}
          max={MAX_HABIT_LIMIT}
          onChange={(v) => setHabitLimit(store, v)}
          format={f.number}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.limitHint')}</Text>
      </Card>
      <Card>
        <MenuRow title={t('settings.season')} detail={t('settings.seasonHint')} onPress={() => router.push('/pause')} />
      </Card>
      <SectionTitle info={t(remindersSupported ? 'settings.remindersPhone' : 'settings.remindersWeb')}>
        {t('settings.reminders')}
      </SectionTitle>
      {remindersSupported ? null : (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('settings.remindersOnlyPhone')}</Text>
        </Card>
      )}
      {remindersSupported ? (
        <Card>
          <Toggle
            label={t('settings.learn')}
            hint={t('settings.learnHint')}
            value={learnOn}
            onChange={(on) => (on ? store.delValue(VALUES.learnRemindersOff) : store.setValue(VALUES.learnRemindersOff, true))}
          />
          {learnOn ? (
            <Suspense fallback={null}>
              <LearnedReminders />
            </Suspense>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
