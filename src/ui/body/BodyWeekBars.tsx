import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { ProgressBar } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';
import type { BodyWeek } from './useBody';

/** The week's endurance minutes and strength and mobility days against their targets. */
export function BodyWeekBars({ week }: { week: BodyWeek }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const rows = (['endurance', 'strength', 'mobility'] as const).map((k) => {
    const label = t(`body.${k}`, { done: f.number(week.mix[k]), target: f.number(week.targets[k]) });
    return { k, label, value: week.mix[k] / week.targets[k] };
  });
  return (
    <>
      {rows.map((r) => (
        <Fragment key={r.k}>
          <Text style={[type.body, { color: colors.text }]}>{r.label}</Text>
          <ProgressBar value={r.value} label={r.label} />
        </Fragment>
      ))}
      {week.allMet ? <Text style={[type.body, { color: colors.accent }]}>{t('body.allMet')}</Text> : null}
    </>
  );
}
