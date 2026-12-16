/**
 * Everything Health Connect holds on the health screen: one tile per figure
 * that has a reading in the last 30 days, with this week's average and how it
 * moved since last week. Android only; off until the person turns it on.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { summariseVitals, VITAL_SPEC, vitalDays, type VitalSummary } from '@/core/health/vitals';
import { backgroundGranted, healthSupported, openHealthSettings, readVitals, requestVitals, vitalsGranted } from '@/health/healthConnect';
import { useAppStore, useToday } from '@/store/hooks';
import { setVitals, useVitals } from '@/store/vitals';
import { Button, Card } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';

export const vitalsAvailable = healthSupported;

function Tile({ s }: { s: VitalSummary }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const unit = VITAL_SPEC[s.field].unit;
  const change = s.change;
  const arrow = change === null || change === 0 ? '' : change > 0 ? '▲' : '▼';
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${t(`checkup.vitals.field.${s.field}`)}: ${f.number(s.latest)} ${unit}`}
      style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}
    >
      <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
        {t(`checkup.vitals.field.${s.field}`)}
      </Text>
      <Text style={[type.heading, { color: colors.text }]} numberOfLines={1}>
        {f.number(s.latest)}
        <Text style={[type.caption, { color: colors.textMuted }]}> {unit}</Text>
      </Text>
      <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
        {t('checkup.vitals.week', { n: f.number(s.week) })}
        {arrow ? ` ${arrow} ${f.number(Math.abs(change ?? 0))}` : ''}
      </Text>
    </View>
  );
}

export function VitalsCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const rows = useVitals();
  const [granted, setGranted] = useState<number | null>(null);
  const [background, setBackground] = useState(false);
  const [note, setNote] = useState(false);

  useEffect(() => {
    let live = true;
    void vitalsGranted().then((n) => live && setGranted(n));
    void backgroundGranted().then((b) => live && setBackground(b));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = async () => {
    setNote(false);
    const n = await requestVitals();
    setGranted(n);
    setBackground(await backgroundGranted());
    if (n === 0) {
      setNote(true);
      return;
    }
    setVitals(store, await readVitals(vitalDays(today)), today);
  };

  if (!vitalsAvailable || granted === null) return null;
  if (granted === 0) {
    return (
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.vitals.intro')}</Text>
        <Button label={t('checkup.vitals.on')} onPress={() => void turnOn()} />
        {note ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('health.denied')}</Text> : null}
      </Card>
    );
  }

  const summary = summariseVitals(rows, today);
  return (
    <Card>
      {summary.length === 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.vitals.none')}</Text>
      ) : (
        <View style={styles.grid}>
          {summary.map((s) => (
            <Tile key={s.field} s={s} />
          ))}
        </View>
      )}
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {t(background ? 'checkup.vitals.background' : 'checkup.vitals.foreground')}
      </Text>
      <Button kind="quiet" label={t('checkup.vitals.manage')} onPress={() => openHealthSettings()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexBasis: '47%', flexGrow: 1, padding: space.md, borderRadius: radius.md, gap: 2 },
});
