import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { addMove } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button, Chips, Stepper } from '../components';
import { useDuration } from '../format';
import { tick } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const KINDS = ['endurance', 'strength', 'mobility'] as const;
type LogKind = (typeof KINDS)[number];
const DEFAULT_MINUTES: Record<LogKind, number> = { endurance: 30, strength: 20, mobility: 10 };

/** Pick what you did and for how long, then log it in one tap. */
export function BodyLog({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const duration = useDuration();
  const [kind, setKind] = useState<LogKind>('endurance');
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES.endurance);
  const [note, setNote] = useState('');

  const pick = (k: LogKind) => {
    setKind(k);
    setMinutes(DEFAULT_MINUTES[k]);
    setNote('');
  };
  const log = () => {
    if (!addMove(store, today, kind, minutes, Date.now())) return;
    tick();
    setNote(t('body.logged', { kind: t(`body.kind.${kind}`), time: duration(minutes) }));
  };

  return (
    <View style={styles.box}>
      <Chips radio options={KINDS.map((k) => ({ value: k, label: t(`body.kind.${k}`) }))} selected={[kind]} onToggle={pick} />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`body.kindHint.${kind}`)}</Text>
      <Stepper label={t('body.minutes')} value={minutes} onChange={setMinutes} min={5} max={240} step={5} format={duration} />
      <Button kind="primary" label={t('body.log')} onPress={log} />
      {note ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: space.sm } });
