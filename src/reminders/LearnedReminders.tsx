/**
 * What the reminders have learned for each habit so far, with a way to start
 * over. Shown under the switch in Settings > Habits.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { bestSoFar } from '@/core/reminders/learn';
import { useHabits } from '@/store/hooks';
import { Button } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { loadLearning, resetLearning } from './learning';

/** Results needed before a habit's learned reminder is worth showing. */
const SHOW_AFTER_DAYS = 7;

export function LearnedReminders() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const habits = useHabits();
  const [cleared, setCleared] = useState(false);
  const [state] = useState(loadLearning);
  const lines = cleared
    ? []
    : habits.flatMap((h) => {
        const best = bestSoFar(state.habits[h.id]);
        if (!best || best.days < SHOW_AFTER_DAYS) return [];
        const minutes = f.number(Math.abs(best.offset));
        const when =
          best.offset < 0
            ? t('settings.learnEarlier', { minutes })
            : best.offset > 0
              ? t('settings.learnLater', { minutes })
              : t('settings.learnSame');
        const wording = t(`settings.word.${best.word}`);
        return [{ id: h.id, text: t('settings.learnedLine', { habit: h.name, when, wording, days: f.number(best.days) }) }];
      });
  if (cleared) return <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.learnResetDone')}</Text>;
  return (
    <>
      {lines.length > 0 ? <Text style={[type.body, { color: colors.text, fontWeight: '600' }]}>{t('settings.learned')}</Text> : null}
      {lines.map((l) => (
        <Text key={l.id} style={[type.caption, { color: colors.textMuted }]}>
          {l.text}
        </Text>
      ))}
      {Object.keys(state.habits).length > 0 ? (
        <Button
          kind="quiet"
          label={t('settings.learnReset')}
          onPress={() => {
            resetLearning();
            setCleared(true);
          }}
        />
      ) : null}
    </>
  );
}
