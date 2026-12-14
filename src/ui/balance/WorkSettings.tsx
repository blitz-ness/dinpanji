/**
 * Work-life balance settings: the switch, working hours, which calendars
 * hold work meetings, and which apps count as work. Everything here is read
 * as daily totals; no message, title or guest is ever read.
 */
import { router } from 'expo-router';
import { getLocales } from 'expo-localization';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { appKind, defaultWorkHours, workWeek, type AppKind, type WorkHours } from '@/core/balance/work';
import { openPhoneUseSettings, phoneUseGranted } from '@/phone/phoneUse';
import { useAppStore, useDeviceId, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { clearWorkRows, setAppKind, setBalanceOn, setWorkHours, useAppKinds, useBalanceOn, useWorkDays, useWorkHours } from '@/store/work';
import { askCalendar, calendarGranted, calendarSupported, phoneCalendars, type PhoneCalendar } from '@/work/calendar';
import { appsOn, chosenCalendars, setAppsOn, setChosenCalendars } from '@/work/local';
import { recentApps, workAppsSupported, type RecentApp } from '@/work/workApps';

import { Button, Card, Chips, Choice, Stepper, Toggle } from '../components';
import { useClock, useDuration, useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const STEP = 30;
const KIND_OPTIONS: AppKind[] = ['work', 'both', 'personal'];

export function WorkSettings() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const on = useBalanceOn();
  const saved = useValue(VALUES.workHours);

  const turn = (next: boolean) => {
    if (next && typeof saved !== 'string') setWorkHours(store, defaultWorkHours(getLocales()[0]?.regionCode));
    setBalanceOn(store, next);
  };

  return (
    <>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('balance.intro')}</Text>
        <Toggle label={t('balance.switch')} hint={t('balance.switchHint')} value={on} onChange={turn} />
        {on ? <Button kind="quiet" label={t('balance.openCheck')} onPress={() => router.push('/balance')} /> : null}
      </Card>
      {on ? (
        <>
          <Week />
          <Hours />
          {calendarSupported ? <Calendars /> : null}
          {workAppsSupported ? <Apps /> : null}
        </>
      ) : null}
      <Card muted>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.privacy')}</Text>
      </Card>
    </>
  );
}

export function Week() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const today = useToday();
  const days = useWorkDays();
  const week = useMemo(() => workWeek(days, today), [days, today]);
  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('balance.weekTitle')}</Text>
      {week.days === 0 && week.ahead === 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.weekNone')}</Text>
      ) : (
        <View style={styles.list}>
          <Text style={[type.body, { color: colors.text }]}>{t('balance.weekMeetings', { time: duration(week.meetings) })}</Text>
          <Text style={[type.body, { color: colors.text }]}>{t('balance.weekApps', { time: duration(week.apps) })}</Text>
          <Text style={[type.body, { color: colors.text }]}>{t('balance.weekAfter', { time: duration(week.after) })}</Text>
          {week.longest > 0 ? (
            <Text style={[type.body, { color: colors.text }]}>{t('balance.weekLongest', { time: duration(week.longest) })}</Text>
          ) : null}
          <Text style={[type.body, { color: colors.text }]}>{t('balance.weekAhead', { time: duration(week.ahead) })}</Text>
        </View>
      )}
    </Card>
  );
}

function Hours() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const clock = useClock();
  const store = useAppStore();
  const hours = useWorkHours();
  const set = (patch: Partial<WorkHours>) => {
    const next = { ...hours, ...patch };
    if (next.start !== next.end) setWorkHours(store, next);
  };
  const toggleDay = (d: number) =>
    set({ days: hours.days.includes(d) ? hours.days.filter((x) => x !== d) : [...hours.days, d].sort((a, b) => a - b) });
  const last = 24 * 60 - STEP;
  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('balance.hoursTitle')}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.hoursHint')}</Text>
      <Stepper
        label={t('balance.start')}
        value={hours.start}
        min={0}
        max={last}
        step={STEP}
        format={clock}
        onChange={(start) => set({ start })}
      />
      <Stepper label={t('balance.end')} value={hours.end} min={0} max={last} step={STEP} format={clock} onChange={(end) => set({ end })} />
      <Chips
        label={t('balance.days')}
        options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: f.weekdayName(d) }))}
        selected={hours.days}
        onToggle={toggleDay}
      />
    </Card>
  );
}

function Calendars() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const [granted, setGranted] = useState<boolean | null>(null);
  const [calendars, setCalendars] = useState<PhoneCalendar[]>([]);
  const [chosen, setChosen] = useState<string[]>(chosenCalendars);

  const load = useCallback(async () => {
    const ok = await calendarGranted();
    const list = ok ? await phoneCalendars() : [];
    return { ok, list };
  }, []);
  const apply = ({ ok, list }: { ok: boolean; list: PhoneCalendar[] }) => {
    setGranted(ok);
    setCalendars(list);
  };
  useEffect(() => {
    let live = true;
    void load().then((r) => live && apply(r));
    return () => {
      live = false;
    };
  }, [load]);

  const allow = async () => {
    if (await askCalendar()) apply(await load());
    else setGranted(false);
  };
  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    setChosen(next);
    setChosenCalendars(next);
    if (next.length === 0) clearWorkRows(store, device, 'meetings');
  };

  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('balance.calendarTitle')}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.calendarHint')}</Text>
      {granted === false ? (
        <Button label={t('balance.calendarAllow')} onPress={() => void allow()} />
      ) : calendars.length === 0 ? (
        granted ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.calendarNone')}</Text>
        ) : null
      ) : (
        <Chips
          options={calendars.map((c) => ({
            value: c.id,
            label: c.title || c.source,
            accessibilityLabel: c.source && c.source !== c.title ? `${c.title}, ${c.source}` : c.title,
          }))}
          selected={chosen}
          onToggle={toggle}
        />
      )}
    </Card>
  );
}

function Apps() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const store = useAppStore();
  const device = useDeviceId();
  const kinds = useAppKinds();
  const [on, setOn] = useState(appsOn);
  const [access, setAccess] = useState(phoneUseGranted);
  const [apps, setApps] = useState<RecentApp[]>([]);

  useEffect(() => {
    if (!on || !access) return;
    let live = true;
    void recentApps(14).then((a) => live && setApps(a));
    return () => {
      live = false;
    };
  }, [on, access]);
  // Usage access is turned on in the phone's settings, so look again when the app comes back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setAccess(phoneUseGranted()));
    return () => sub.remove();
  }, []);

  const turn = (next: boolean) => {
    setOn(next);
    setAppsOn(next);
    if (!next) clearWorkRows(store, device, 'workUse');
  };

  return (
    <Card>
      <Toggle label={t('balance.appsSwitch')} hint={t('balance.appsHint')} value={on} onChange={turn} />
      {on && !access ? <Button label={t('balance.appsAccess')} onPress={() => openPhoneUseSettings()} /> : null}
      {on && access
        ? apps.map((a) => (
            <View key={a.id} style={styles.app}>
              <Text style={[type.body, { color: colors.text }]}>{`${a.label} · ${duration(Math.round(a.minutes / 14))}`}</Text>
              <Choice<AppKind>
                options={KIND_OPTIONS.map((k) => ({ value: k, label: t(`balance.kind.${k}`) }))}
                value={appKind(a.id, kinds) ?? 'personal'}
                onChange={(k) => setAppKind(store, a.id, k, a.label)}
              />
            </View>
          ))
        : null}
      {on && access && apps.length > 0 ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.appsPerDay')}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
  app: { gap: space.xs },
});
