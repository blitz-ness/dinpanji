/**
 * Today's energy, from the profile's wake and bed times: a bar of the day's
 * phases with a mark for now, the phase you're in with what it suits, and the
 * one after it. It moves with the clock, once a minute.
 */
import { router } from 'expo-router';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { energyAt, energySchedule, type EnergyPhase } from '@/core/energy/schedule';
import { DEFAULT_PERSONA } from '@/core/persona/persona';
import { toMinutes } from '@/core/persona/setup';
import { usePersona } from '@/store/persona';

import { Button, Card } from '../components';
import { useClock } from '../format';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';

// The sleep debt line loads with the daily check-in's, so it isn't shared code in the first load.
const EnergyDebtNote = lazy(() => import('../SleepDebtLine').then((m) => ({ default: m.EnergyDebtNote })));

/** How strongly each phase is drawn, so the peaks stand out. */
const STRENGTH: Record<EnergyPhase, number> = { groggy: 0.3, peak: 1, dip: 0.3, second: 0.75, steady: 0.45, windDown: 0.15 };

function useMinuteOfDay(): number {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function EnergyCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const clock = useClock();
  const persona = usePersona();
  const now = useMinuteOfDay();
  const wake = toMinutes(persona?.wake ?? DEFAULT_PERSONA.wake);
  const sleep = toMinutes(persona?.sleep ?? DEFAULT_PERSONA.sleep);
  const schedule = useMemo(() => energySchedule(wake, sleep), [wake, sleep]);
  const at = energyAt(schedule, now);
  const day = schedule[schedule.length - 1]!.end - schedule[0]!.start;
  const time = (minutes: number) => clock(((minutes % 1440) + 1440) % 1440);

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('energy.title')}</Text>
      {at.current ? (
        <>
          <Text accessibilityLiveRegion="polite" style={[type.heading, { color: colors.text }]}>
            {t('energy.now', { phase: t(`energy.phase.${at.current.phase}`), until: time(at.current.end) })}
          </Text>
          <Text style={[type.body, { color: colors.textMuted }]}>{t(`energy.tip.${at.current.phase}`)}</Text>
        </>
      ) : (
        <Text style={[type.heading, { color: colors.text }]}>{t('energy.asleep', { wake: time(at.next.start) })}</Text>
      )}

      <View
        style={styles.bar}
        accessible
        accessibilityLabel={schedule.map((w) => `${t(`energy.phase.${w.phase}`)} ${time(w.start)}`).join(', ')}
      >
        {schedule.map((w) => (
          <View
            key={w.phase}
            style={[styles.segment, { flex: w.end - w.start, backgroundColor: colors.accent, opacity: STRENGTH[w.phase] }]}
          />
        ))}
        {at.current ? <View style={[styles.marker, { left: `${at.through * 100}%`, backgroundColor: colors.text }]} /> : null}
      </View>
      <View style={styles.ends}>
        <Text style={[type.caption, { color: colors.textMuted }]}>{time(schedule[0]!.start)}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>{time(schedule[0]!.start + day)}</Text>
      </View>

      {at.current ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('energy.next', { phase: t(`energy.phase.${at.next.phase}`).toLowerCase(), at: time(at.next.start) })}
        </Text>
      ) : null}
      <Suspense fallback={null}>
        <EnergyDebtNote />
      </Suspense>
      {persona ? null : <Button kind="quiet" label={t('energy.setDay')} onPress={() => router.push('/profile')} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 14, borderRadius: radius.full, overflow: 'hidden', gap: 2, marginTop: space.sm },
  segment: { height: '100%' },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 3, marginLeft: -1.5, borderRadius: 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
