import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { supported as remindersSupported } from '@/reminders/notify';
import { setHabitLimit } from '@/store/actions';
import { useAppStore, useHabitLimit } from '@/store/hooks';
import { Card, MenuRow, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export default function HabitPrefs() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const limit = useHabitLimit();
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
      <SectionTitle>{t('settings.reminders')}</SectionTitle>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>
          {remindersSupported ? t('settings.remindersPhone') : t('settings.remindersWeb')}
        </Text>
      </Card>
    </Screen>
  );
}
