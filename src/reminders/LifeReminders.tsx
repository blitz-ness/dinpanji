/**
 * Asks about the Life areas when it fits: learns when each is logged on this device, plans the
 * questions for the days ahead and tells Today which one fits now. Renders nothing.
 */
import { getLocales } from 'expo-localization';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { defaultWorkHours } from '@/core/balance/work';
import { HEALTH_MOVE_PREFIX } from '@/core/body/body';
import { addDays, dateOf, weekday, type DayKey } from '@/core/dates';
import { dayFromProfile, DEFAULT_DAY } from '@/core/energy/day';
import { endsAt } from '@/core/focus/focus';
import { pausedDays } from '@/core/pause/pause';
import {
  askNow,
  bestMinute,
  logCount,
  noteLog,
  parseLifeState,
  PLAN_DAYS,
  planAsks,
  type LifeDay,
  type LifeState,
} from '@/core/reminders/life';
import { busyOn, lifeTopics, type LifeFacts } from '@/core/reminders/lifeTopics';
import {
  useAims,
  useAttentionDays,
  useAttentionOn,
  useBodyOn,
  useCompassOn,
  useContacts,
  useDayLogOn,
  useDayLogs,
  useMoneyMonths,
  useMoneyOn,
  useMoves,
  usePauses,
  usePeople,
  usePeopleOn,
  usePlanItems,
  usePlanOn,
  useReadDays,
  useReadingOn,
  useReflectOn,
  useReflections,
  useRestDays,
  useToday,
} from '@/store/hooks';
import { getLocal, setLocal } from '@/store/local';
import { VALUES } from '@/store/rows';
import { useSync } from '@/store/SyncProvider';
import { useBalanceOn, useBurnoutChecks, useWorkHours } from '@/store/work';
import { useFocusState } from '@/ui/focus/focusRun';
import { calendarGranted, calendarSupported, readEvents } from '@/work/calendar';
import { chosenCalendars } from '@/work/local';

import { lifeArea, NOTHING, publishLife } from './lifeNow';
import { dismissLife, hasPermission, scheduleLife } from './notify';

/** Learned on this device and kept there, like the habit reminders' learning. */
const KEY = 'lifeAsks';
const AGAIN_MS = 5 * 60_000;
/** Logs before a time counts as the person's own rather than a first guess. */
const LEARNED_AFTER = 3;

const load = (): LifeState => parseLifeState(getLocal(KEY));
const save = (state: LifeState) => setLocal(KEY, JSON.stringify(state));
const minuteNow = () => new Date().getHours() * 60 + new Date().getMinutes();

/** The moment a minute of a day falls on this device's clock. */
function momentOf(day: DayKey, minute: number): Date {
  const d = dateOf(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minute);
}

/** Meetings from the calendars marked as work. */
async function meetings(today: DayKey): Promise<{ start: number; end: number }[]> {
  const ids = chosenCalendars();
  if (!calendarSupported || ids.length === 0 || !(await calendarGranted())) return [];
  const events = await readEvents(ids, momentOf(today, 0), momentOf(addDays(today, PLAN_DAYS), 0));
  return events.filter((e) => e.busy && !e.allDay);
}

export function LifeReminders() {
  const { t } = useTranslation();
  const today = useToday();
  const asks = useValue(VALUES.lifeAsksOff) !== true;

  const on = {
    dayLog: useDayLogOn(),
    plan: usePlanOn(),
    body: useBodyOn(),
    attention: useAttentionOn(),
    reading: useReadingOn(),
    people: usePeopleOn(),
    reflect: useReflectOn(),
    money: useMoneyOn(),
    compass: useCompassOn(),
    balance: useBalanceOn(),
  };
  const onKeys = Object.entries(on)
    .filter(([, v]) => v)
    .map(([k]) => k)
    .join(',');

  const dayLogs = useDayLogs();
  const plan = usePlanItems();
  const moves = useMoves();
  const restDays = useRestDays();
  const attention = useAttentionDays();
  const readDays = useReadDays();
  const people = usePeople();
  const contacts = useContacts();
  const reflections = useReflections();
  const months = useMoneyMonths();
  const aims = useAims();
  const checks = useBurnoutChecks();
  const facts = useMemo<LifeFacts>(
    () => ({ dayLogs, plan, moves, restDays, attention, readDays, people, contacts, reflections, months, aims, checks }),
    [dayLogs, plan, moves, restDays, attention, readDays, people, contacts, reflections, months, aims, checks],
  );
  const topics = useMemo(() => lifeTopics(facts).filter((x) => onKeys.split(',').includes(lifeArea(x.key))), [facts, onKeys]);

  // What was just logged by hand here teaches when it suits; what sync or a watch brings in doesn't.
  const { view } = useSync();
  const syncing = view.kind === 'on' && view.status?.state === 'syncing';
  const before = useRef<{ day: DayKey; done: Set<string> } | null>(null);
  useEffect(() => {
    const byHand = lifeTopics({ ...facts, moves: facts.moves.filter((m) => !m.id.startsWith(HEALTH_MOVE_PREFIX)) });
    const done = byHand.filter((x) => x.done(today)).map((x) => x.key);
    const last = before.current;
    before.current = { day: today, done: new Set(done) };
    if (!asks || syncing || last?.day !== today || AppState.currentState !== 'active') return;
    const fresh = done.filter((key) => !last.done.has(key));
    if (fresh.length === 0) return;
    save(fresh.reduce((state, key) => noteLog(state, key, today, minuteNow()), load()));
    fresh.forEach((key) => void dismissLife(key, today));
  }, [facts, today, asks, syncing]);

  const profile = useValue(VALUES.persona);
  const savedHours = useValue(VALUES.workHours);
  const hours = useWorkHours();
  const pauses = usePauses();
  const { run } = useFocusState();

  useEffect(() => {
    const { wake, sleep } = dayFromProfile(profile) ?? DEFAULT_DAY;
    const workDays = typeof savedHours === 'string' ? hours.days : defaultWorkHours(getLocales()[0]?.regionCode).days;
    const paused = pausedDays(pauses, addDays(today, PLAN_DAYS));
    let cancelled = false;
    const look = async () => {
      const [canSend, meets] = await Promise.all([
        hasPermission().catch(() => false),
        onKeys.includes('balance') ? meetings(today).catch(() => []) : [],
      ]);
      if (cancelled) return;
      const clock = Date.now();
      const focus = run ? endsAt(run, clock) : null;
      const busy = focus ? [...meets, { start: clock, end: focus }] : meets;
      const at: LifeDay = {
        today,
        now: minuteNow(),
        wake,
        sleep,
        isOff: (day) => !workDays.includes(weekday(day)),
        isQuiet: (day) => paused.has(day),
        busy: (day) => busyOn(busy, day),
        canSend,
      };
      const state = planAsks(load(), asks ? topics : [], at);
      save(state);
      publishLife(
        asks
          ? {
              ask: at.isQuiet(today) ? null : askNow(state, topics, today, at.now),
              times: topics.map((x) => ({
                key: x.key,
                minute: bestMinute(state, x, today, at),
                learned: logCount(state, x.key) >= LEARNED_AFTER,
              })),
            }
          : NOTHING,
      );
      const coming = state.asks
        .filter((a) => a.sent)
        .map((a) => ({
          key: a.key,
          day: a.day,
          at: momentOf(a.day, a.minute),
          content: { title: t(`asks.${a.key}.title`), body: t(`asks.${a.key}.body`) },
        }));
      await scheduleLife(
        coming.filter((c) => c.at.getTime() > Date.now()),
        t('asks.channel'),
      );
    };
    void look();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void look();
    }, AGAIN_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void look();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [asks, topics, onKeys, today, profile, savedHours, hours, pauses, run, t]);

  return null;
}
