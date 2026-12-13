import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { remainingMs } from '@/core/focus/focus';
import { Button, Card } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { useFocusState, useNow } from './focusRun';
import { useFocusFormat } from './format';

/** Shows a running focus session on Today, so it is never out of sight. */
export function FocusCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const ff = useFocusFormat();
  const { run } = useFocusState();
  const now = useNow(run !== null && run.pausedAt === null);
  if (!run) return null;
  return (
    <Card>
      <Text style={[type.body, { color: colors.text }]}>
        {run.pausedAt !== null ? t('focus.todayCardPaused') : t('focus.todayCard', { time: ff.clock(remainingMs(run, now)) })}
      </Text>
      <Button label={t('focus.open')} onPress={() => router.push('/focus')} />
    </Card>
  );
}
