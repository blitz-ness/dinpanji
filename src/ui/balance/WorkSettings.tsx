/**
 * Work-life balance settings: the switch, working hours, which calendars
 * hold work meetings, and which apps count as work. Everything here is read
 * as daily totals; no message, title or guest is ever read.
 */
import { router } from 'expo-router';
import { getLocales } from 'expo-localization';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { addDays, dayRange } from '@/core/dates';
import { appKind, defaultWorkHours, isDayOff, workWeek, type AppKind, type DayHours, type WorkHours } from '@/core/balance/work';
import { openPhoneUseSettings, phoneUseGranted } from '@/phone/phoneUse';
import { useAppStore, useDeviceId, useToday } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import {
  clearWorkRows,
  setAppKind,
  setBalanceOn,
  setExtraWork,
  setWorkHours,
  useAppKinds,
  useBalanceOn,
  useExtraWork,
  useWorkDays,
  useWorkHours,
} from '@/store/work';
import { askCalendar, calendarGranted, calendarSupported, phoneCalendars, type PhoneCalendar } from '@/work/calendar';
import { appsOn, chosenCalendars, setAppsOn, setChosenCalendars } from '@/work/local';
import { recentApps, workAppsSupported, type RecentApp } from '@/work/workApps';

import { SectionTitle, Button, Card, Chips, Choice, Toggle } from '../components';
import { useClock, useDuration, useFormat } from '../format';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { TimePick } from '@/ui/time/TimePick';

/** When most working days start and end, and the last minute of a day. */
const STARTS = [8 * 60, 9 * 60, 10 * 60];
const ENDS = [17 * 60, 18 * 60, 19 * 60];
const LAST = 24 * 60 - 1;
const KIND_OPTIONS: AppKind[] = ['work', 'both', 'personal'];

export function WorkSettings() {
  const { t } = useTranslation();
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
        <Toggle label={t('balance.switch')} hint={`${t('balance.intro')}\n\n${t('balance.privacy')}`} value={on} onChange={turn} />
        {on ? <Button kind="quiet" label={t('balance.openCheck')} onPress={() => router.push('/balance')} /> : null}
      </Card>
      {on ? (
        <>
          <Week />
          <Hours />
          <ExtraWorkCard />
          {calendarSupported ? <Calendars /> : null}
          {workAppsSupported ? <Apps /> : null}
        </>
      ) : null}
    </>
  );
}

export function Week() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const today = useToday();
  const days = useWorkDays();
  const extras = useExtraWork();
  const week = useMemo(() => workWeek(days, today, extras), [days, today, extras]);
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
          {week.daysOffWorked > 0 ? (
            <Text style={[type.body, { color: colors.warmText }]}>
              {t('balance.weekDaysOff', { count: week.daysOffWorked, n: week.daysOffWorked, time: duration(week.daysOffMinutes) })}
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}

function Hours() {
  const { t } = useTranslation();
  const f = useFormat();
  const store = useAppStore();
  const hours = useWorkHours();
  const set = (patch: Partial<WorkHours>) => {
    const next = { ...hours, ...patch };
    if (next.start !== next.end) setWorkHours(store, next);
  };
  const toggleDay = (d: number) =>
    set({ days: hours.days.includes(d) ? hours.days.filter((x) => x !== d) : [...hours.days, d].sort((a, b) => a - b) });
  return (
    <Card>
      <SectionTitle inCard info={t('balance.hoursHint')}>
        {t('balance.hoursTitle')}
      </SectionTitle>
      <TimePick
        clock
        label={t('balance.start')}
        value={hours.start}
        onChange={(start) => set({ start })}
        quick={STARTS}
        min={0}
        max={LAST}
      />
      <TimePick clock label={t('balance.end')} value={hours.end} onChange={(end) => set({ end })} quick={ENDS} min={0} max={LAST} />
      <Chips
        label={t('balance.days')}
        options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: f.weekdayName(d) }))}
        selected={hours.days}
        onToggle={toggleDay}
      />
      <PerDayHours hours={hours} />
    </Card>
  );
}

/** Hours of their own for some weekdays, such as a short Thursday. */
function PerDayHours({ hours }: { hours: WorkHours }) {
  const { t } = useTranslation();
  const f = useFormat();
  const store = useAppStore();
  const [open, setOpen] = useState(() => Object.keys(hours.perDay ?? {}).length > 0);
  const [day, setDay] = useState<number>(() => hours.days[hours.days.length - 1] ?? 0);
  if (hours.days.length === 0) return null;
  const chosen = hours.days.includes(day) ? day : hours.days[0]!;
  const own = hours.perDay?.[chosen];
  const current: DayHours = own ?? { start: hours.start, end: hours.end };
  const save = (perDay: WorkHours['perDay']) => {
    const next: WorkHours = { ...hours, perDay };
    if (!perDay || Object.keys(perDay).length === 0) delete next.perDay;
    setWorkHours(store, next);
  };
  const setDayHours = (patch: Partial<DayHours>) => {
    const h = { ...current, ...patch };
    if (h.start === h.end) return;
    save({ ...hours.perDay, [chosen]: h });
  };
  const reset = () => {
    const { [chosen]: _gone, ...rest } = hours.perDay ?? {};
    save(rest);
  };
  const turn = (on: boolean) => {
    setOpen(on);
    if (!on) save(undefined);
  };
  return (
    <>
      <Toggle label={t('balance.perDay')} hint={t('balance.perDayHint')} value={open} onChange={turn} />
      {open ? (
        <>
          <Choice
            options={hours.days.map((d) => ({
              value: d,
              label: hours.perDay?.[d] ? `${f.weekdayName(d)} •` : f.weekdayName(d),
            }))}
            value={chosen}
            onChange={setDay}
          />
          <TimePick
            clock
            label={t('balance.start')}
            value={current.start}
            onChange={(start) => setDayHours({ start })}
            quick={STARTS}
            min={0}
            max={LAST}
          />
          <TimePick
            clock
            label={t('balance.end')}
            value={current.end}
            onChange={(end) => setDayHours({ end })}
            quick={ENDS}
            min={0}
            max={LAST}
          />
          {own ? <Button kind="quiet" label={t('balance.perDayReset', { day: f.weekdayName(chosen) })} onPress={reset} /> : null}
        </>
      ) : null}
    </>
  );
}

/** Emergency work on a day off: logged by hand, since no app can tell a deadline from a hobby. */
function ExtraWorkCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const clock = useClock();
  const store = useAppStore();
  const today = useToday();
  const hours = useWorkHours();
  const extras = useExtraWork();
  const daysOff = useMemo(
    () =>
      dayRange(addDays(today, -6), today)
        .filter((d) => isDayOff(d, hours))
        .reverse(),
    [today, hours],
  );
  const [day, setDay] = useState<string | null>(null);
  const [span, setSpan] = useState<DayHours>({ start: 10 * 60, end: 14 * 60 });
  const chosen = day && daysOff.includes(day) ? day : daysOff[0];
  const recent = extras.filter((e) => e.day >= addDays(today, -29)).reverse();
  return (
    <Card>
      <SectionTitle inCard info={t('balance.extraHint')}>
        {t('balance.extraTitle')}
      </SectionTitle>
      {chosen ? (
        <>
          <Choice
            label={t('balance.extraDay')}
            options={daysOff.map((d) => ({ value: d, label: f.shortDate(d) }))}
            value={chosen}
            onChange={setDay}
            scroll
          />
          <TimePick
            clock
            label={t('balance.start')}
            value={span.start}
            onChange={(start) => setSpan((s) => ({ ...s, start }))}
            quick={STARTS}
            min={0}
            max={LAST}
          />
          <TimePick
            clock
            label={t('balance.end')}
            value={span.end}
            onChange={(end) => setSpan((s) => ({ ...s, end }))}
            quick={ENDS}
            min={0}
            max={LAST}
          />
          <Button
            label={t('balance.extraSave')}
            onPress={() => {
              if (span.start !== span.end) setExtraWork(store, chosen, span, today);
            }}
          />
        </>
      ) : (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.extraNoDayOff')}</Text>
      )}
      {recent.length === 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.extraNone')}</Text>
      ) : (
        recent.map((e) => (
          <View key={e.day} style={styles.extraRow}>
            <Text style={[type.body, { color: colors.text, flex: 1 }]}>
              {t('balance.extraRow', { day: f.shortDate(e.day), from: clock(e.start), to: clock(e.end) })}
            </Text>
            <Button kind="quiet" label={t('balance.extraRemove')} onPress={() => setExtraWork(store, e.day, null, today)} />
          </View>
        ))
      )}
    </Card>
  );
}

function Calendars() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const [granted, setGranted] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [calendars, setCalendars] = useState<PhoneCalendar[]>([]);
  const [chosen, setChosen] = useState<string[]>(chosenCalendars);

  // Looked at again when the app comes back, since access can be given in the phone's settings.
  useEffect(() => {
    let live = true;
    const load = async () => {
      const ok = await calendarGranted();
      const list = ok ? await phoneCalendars() : [];
      if (!live) return;
      setGranted(ok);
      setCalendars(list);
    };
    void load();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void load());
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const allow = async () => {
    const answer = await askCalendar();
    setBlocked(answer === 'blocked');
    if (answer !== 'allowed') return;
    setCalendars(await phoneCalendars());
    setGranted(true);
  };
  const mark = (id: string, kind: 'work' | 'personal') => {
    const others = chosen.filter((x) => x !== id);
    const next = kind === 'work' ? [...others, id] : others;
    setChosen(next);
    setChosenCalendars(next);
    if (next.length === 0) clearWorkRows(store, device, 'meetings');
  };
  const picked = calendars.some((c) => chosen.includes(c.id));

  return (
    <Card>
      <SectionTitle inCard info={t('balance.calendarHint')}>
        {t('balance.calendarTitle')}
      </SectionTitle>
      {granted === false ? (
        blocked ? (
          <>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.calendarBlocked')}</Text>
            <Button label={t('balance.calendarSettings')} onPress={() => void Linking.openSettings()} />
          </>
        ) : (
          <Button label={t('balance.calendarAllow')} onPress={() => void allow()} />
        )
      ) : null}
      {granted && (calendars.length === 0 || !picked) ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t(calendars.length === 0 ? 'balance.calendarNone' : 'balance.calendarPick')}
        </Text>
      ) : null}
      {calendars.map((c) => {
        const name = c.title || c.source;
        const account = c.source && c.source !== name ? c.source : '';
        return (
          <View key={c.id} style={styles.calendar}>
            <View style={styles.calendarName}>
              <View style={[styles.dot, { backgroundColor: c.color || colors.accent }]} />
              <View style={styles.grow}>
                <Text style={[type.label, { color: colors.text }]}>{name}</Text>
                {account ? <Text style={[type.caption, { color: colors.textMuted }]}>{account}</Text> : null}
              </View>
            </View>
            <Choice
              name={account ? `${name}, ${account}` : name}
              options={[
                { value: 'work', label: t('balance.calendarKind.work') },
                { value: 'personal', label: t('balance.calendarKind.personal') },
              ]}
              value={chosen.includes(c.id) ? 'work' : 'personal'}
              onChange={(kind) => mark(c.id, kind)}
            />
          </View>
        );
      })}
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
  calendar: { gap: space.sm, paddingTop: space.sm },
  calendarName: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dot: { width: 14, height: 14, borderRadius: radius.full },
  grow: { flex: 1 },
  extraRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
