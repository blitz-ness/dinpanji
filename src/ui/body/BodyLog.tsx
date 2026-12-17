import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { addMove } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button, Chips } from '../components';
import { useDuration } from '../format';
import { celebrate } from '../motion';
import { useColors } from '../theme';
import { TimePick } from '../time/TimePick';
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

  const pick = (k: LogKind) => {
    setKind(k);
    setMinutes(DEFAULT_MINUTES[k]);
  };
  const log = () => {
    if (!addMove(store, today, kind, minutes, Date.now())) return;
    celebrate({ kind: 'done', emoji: '💪', name: t('body.logged', { kind: t(`body.kind.${kind}`), time: duration(minutes) }) });
  };

  return (
    <View style={styles.box}>
      <Chips radio options={KINDS.map((k) => ({ value: k, label: t(`body.kind.${k}`) }))} selected={[kind]} onToggle={pick} />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`body.kindHint.${kind}`)}</Text>
      <TimePick label={t('body.minutes')} value={minutes} onChange={setMinutes} quick={[10, 20, 30, 45, 60]} min={1} max={240} />
      <Button kind="primary" label={t('body.log')} onPress={log} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: space.sm } });
