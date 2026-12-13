import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { askToCheckBack, dayOfSeason, type Pause } from '@/core/pause/pause';
import { endPause } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button, Card } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';

/** A gentle season on Today: since when, until when, and a way back whenever you're ready. */
export function PauseCard({ pause, today }: { pause: Pause; today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const started = pause.from <= today;
  const dates = { date: f.shortDate(pause.from), end: pause.to ? f.shortDate(pause.to) : '' };
  const heading = started ? t(pause.to ? 'pause.nowUntil' : 'pause.now', dates) : t(pause.to ? 'pause.nextUntil' : 'pause.next', dates);
  const days = started ? dayOfSeason(pause, today) : 0;
  return (
    <Card muted>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`pause.reasons.${pause.reason}`)}</Text>
      <Text style={[type.heading, { color: colors.text }]}>{heading}</Text>
      {started ? <Text style={[type.body, { color: colors.text }]}>{t('pause.cardBody')}</Text> : null}
      {pause.note ? <Text style={[type.body, { color: colors.textMuted }]}>{pause.note}</Text> : null}
      {askToCheckBack(pause, today) ? (
        <Text style={[type.body, { color: colors.textMuted }]}>{t('pause.checkBack', { n: f.number(days - 1) })}</Text>
      ) : null}
      <Button
        label={started ? t('pause.end') : t('pause.cancel')}
        accessibilityHint={started ? t('pause.endHint') : undefined}
        onPress={() => endPause(store, pause.id, today)}
      />
      <Button kind="quiet" label={t('pause.open')} onPress={() => router.push('/pause')} />
    </Card>
  );
}
