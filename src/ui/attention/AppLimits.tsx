import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { APP_MINUTES, MAX_APP_LIMITS, minutesUsed } from '@/core/attention/appLimits';
import { setAppLimits, useAppLimits } from '@/phone/appLimits';
import { openPhoneUseSettings, phoneUseGranted } from '@/phone/phoneUse';
import { hasPermission, requestPermission } from '@/reminders/notify';
import { useToday } from '@/store/hooks';
import { readAppSpans, recentApps, type RecentApp } from '@/work/workApps';

import { Button, Card, Chips, ProgressBar } from '../components';
import { useDuration } from '../format';
import { useColors } from '../theme';
import { TimePick } from '../time/TimePick';
import { space, type } from '../tokens';

/** How many apps are offered, the most used first. */
const OFFERED = 12;
const QUICK = [15, 30, 60] as const;
const BEFORE_MIDNIGHT = 3 * 3_600_000;

/** Minutes a day for the apps that pull hardest. The phone says once when they are used up; nothing is blocked. */
export function AppLimits() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const today = useToday();
  const limits = useAppLimits();
  const [access, setAccess] = useState(phoneUseGranted);
  const [allowed, setAllowed] = useState(true);
  const [apps, setApps] = useState<RecentApp[] | null>(null);
  const [used, setUsed] = useState<Map<string, number>>(new Map());
  const ids = limits.map((l) => l.id).join('\n');

  useEffect(() => {
    let live = true;
    const look = async () => {
      setAccess(phoneUseGranted());
      setAllowed(await hasPermission().catch(() => true));
      if (!ids) return;
      const [y, m, d] = today.split('-').map(Number);
      const midnight = new Date(y!, m! - 1, d).getTime();
      const spans = await readAppSpans(midnight - BEFORE_MIDNIGHT, Date.now(), ids.split('\n'));
      if (live) setUsed(minutesUsed(spans, midnight));
    };
    void look();
    // Both permissions are given outside the app, and use goes on there too.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void look());
    return () => {
      live = false;
      sub.remove();
    };
  }, [ids, today]);

  const pick = async () => setApps(await recentApps(14));
  const offered = (apps ?? []).filter((a) => !limits.some((l) => l.id === a.id)).slice(0, OFFERED);

  if (!access)
    return (
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('appLimits.access')}</Text>
        <Button label={t('balance.appsAccess')} onPress={() => openPhoneUseSettings()} />
      </Card>
    );
  return (
    <Card>
      {limits.map((l) => {
        const spent = used.get(l.id) ?? 0;
        const said = t('appLimits.used', { used: duration(spent), limit: duration(l.minutes) });
        return (
          <View key={l.id} style={styles.app}>
            <View style={styles.row}>
              <Text style={[type.heading, styles.grow, { color: colors.text }]}>{l.label}</Text>
              <Button kind="quiet" label={t('common.remove')} onPress={() => setAppLimits(limits.filter((x) => x.id !== l.id))} />
            </View>
            <ProgressBar value={Math.min(1, spent / l.minutes)} label={said} />
            <Text style={[type.caption, { color: colors.textMuted }]} aria-hidden>
              {said}
            </Text>
            <TimePick
              name={l.label}
              value={l.minutes}
              onChange={(minutes) => setAppLimits(limits.map((x) => (x.id === l.id ? { ...x, minutes } : x)))}
              quick={QUICK}
              min={APP_MINUTES.min}
              max={APP_MINUTES.max}
            />
          </View>
        );
      })}
      {limits.length > 0 && !allowed ? (
        <Button
          label={t('appLimits.allow')}
          onPress={() =>
            void requestPermission()
              .then(setAllowed)
              .catch(() => undefined)
          }
        />
      ) : null}
      {apps && offered.length > 0 && limits.length < MAX_APP_LIMITS ? (
        <Chips
          label={t('appLimits.which')}
          options={offered.map((a) => ({ value: a.id, label: a.label }))}
          selected={[]}
          onToggle={(id) => {
            const app = offered.find((a) => a.id === id);
            if (!app) return;
            setAppLimits([...limits, { id, label: app.label, minutes: APP_MINUTES.default }]);
            setApps(null);
            void requestPermission()
              .then(setAllowed)
              .catch(() => undefined);
          }}
        />
      ) : null}
      {apps && offered.length === 0 ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('appLimits.none')}</Text> : null}
      {!apps && limits.length < MAX_APP_LIMITS ? <Button label={t('appLimits.add')} onPress={() => void pick()} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  app: { gap: space.sm, paddingBottom: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
});
