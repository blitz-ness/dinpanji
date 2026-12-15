/**
 * The For now card on Today: one gentle suggestion that fits the hour and
 * the Charge, with one key to do it and one to close it for the day.
 *
 * - Evening, when calm counts: a minute of slow breathing.
 * - A low Charge: a rest day, where the tiny versions count fully.
 * - A charged morning, when focus counts: a 25-minute focus block.
 *
 * Loaded with import(), and its strings live in the area files. See ADR 54.
 */
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import type { ForNowKind } from '@/core/charge/forNow';
import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const GO: Record<ForNowKind, Href | null> = {
  windDown: '/breathe?minutes=1',
  rest: null,
  focus: '/focus?minutes=25',
};

export function ForNowCard({ today, kind }: { today: string; kind: ForNowKind }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const closed = useValue(VALUES.forNowClosed) === today;
  if (closed) return null;
  const go = GO[kind];
  return (
    <Card tone={kind === 'rest' ? 'warm' : 'soft'}>
      <Text style={[type.label, { color: colors.accent }]}>{t('forNow.title')}</Text>
      <Text style={[type.bodyStrong, { color: colors.text }]}>{t(`forNow.${kind}.title`)}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`forNow.${kind}.body`)}</Text>
      <View style={styles.keys}>
        {go ? <Button kind="primary" label={t(`forNow.${kind}.go`)} onPress={() => router.push(go)} style={styles.key} /> : null}
        <Button kind="quiet" label={t('forNow.close')} onPress={() => store.setValue(VALUES.forNowClosed, today)} style={styles.key} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  keys: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  key: { flexGrow: 1 },
});
