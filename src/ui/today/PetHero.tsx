/**
 * The top of Today: the pet under a sky that follows the hour, saying the one thing most worth
 * knowing now, with the day's progress under it. Everything Today used to show as separate cards
 * (the suggestion, the likely slip, the review, the season) takes its turn in the bubble.
 *
 * Today loads this with import(), so on the web it stays out of the first load.
 */
import { router, useIsFocused, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import type { Charge } from '@/core/charge/charge';
import { parseCounts } from '@/core/charge/counts';
import { forNowKind } from '@/core/charge/forNow';
import { remainingMs } from '@/core/focus/focus';
import { bubbleFor, momentFor, type BubbleKind, type MomentKind } from '@/core/pet';
import { currentOrNext } from '@/core/pause/pause';
import { askAboutDay } from '@/core/persona/setup';
import { checkInTiny } from '@/store/actions';
import {
  useAppStore,
  useDayLogOn,
  useDayLogs,
  useDeviceId,
  usePauses,
  usePet,
  usePetSettings,
  useReflectOn,
  useReflections,
} from '@/store/hooks';
import { usePersona } from '@/store/persona';
import { VALUES } from '@/store/rows';

import { Button } from '../components';
import { useFocusState, useNow } from '../focus/focusRun';
import { useFocusFormat } from '../focus/format';
import { useFormat } from '../format';
import { celebrate, tick, useReducedMotion } from '../motion';
import { Bubble } from '../pet/Bubble';
import { Moment } from '../pet/Moment';
import { Pet } from '../pet/Pet';
import type { PetCue } from '../pet/PetArt';
import { Defs, LinearGradient, Rect, Stop, Svg } from '../pet/svg';
import { usePetText } from '../pet/usePetText';
import { useSlipHint } from '../predict/Hints';
import { useCharge } from '../pulse/useCharge';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';

const PET = 136;
const MOMENT_DELAY = 700;

/** Light-mode skies, top to bottom, by the part of the day; a low Charge turns them to soft lilac. */
const SKIES = {
  dawn: ['#CFE1FF', '#E8EEFF', '#FFEBD3'],
  day: ['#BFE0FF', '#D6E9FF', '#E9F3FF'],
  dusk: ['#D9D2FF', '#F0E4FA', '#FFD9C2'],
  night: ['#B9B3F5', '#DCD3F7', '#F6E3EF'],
  rest: ['#DCD6FF', '#ECE8FF', '#F4F1FF'],
} as const;

function skyFor(hour: number, level: Charge['level'] | null): keyof typeof SKIES {
  if (hour >= 21 || hour < 5) return 'night';
  if (level === 'low') return 'rest';
  if (hour < 11) return 'dawn';
  if (hour < 17) return 'day';
  return 'dusk';
}

export interface PetHeroProps {
  today: string;
  hour: number;
  habits: number;
  done: number;
  due: number;
  reviewDue: boolean;
  predictOn: boolean;
  cue: PetCue;
  onPat: () => void;
  /** Told the Charge level each time it changes, so Today can lead with tiny versions on a low day. */
  onLevel: (level: Charge['level'] | null) => void;
}

export function PetHero({ today, hour, habits, done, due, reviewDue, predictOn, cue, onPat, onLevel }: PetHeroProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const ff = useFocusFormat();
  const colors = useColors();
  const dark = useColorScheme() === 'dark';
  const store = useAppStore();
  const device = useDeviceId();
  const pet = usePet();
  const settings = usePetSettings();
  const words = usePetText(pet, settings.name);
  const charge = useCharge(today);
  const level = charge?.level ?? null;
  useEffect(() => onLevel(level), [onLevel, level]);

  const slip = useSlipHint(today, predictOn);
  const { run } = useFocusState();
  const now = useNow(run !== null && run.pausedAt === null);
  const season = currentOrNext(usePauses(), today);
  const dayLogOn = useDayLogOn();
  const mood = useDayLogs().find((d) => d.day === today)?.mood ?? 0;
  const reflectOn = useReflectOn();
  const answered = useReflections().some((r) => r.day === today);
  const forNowClosed = useValue(VALUES.forNowClosed) === today;
  const savedCounts = useValue(VALUES.pulseCounts);

  const persona = usePersona();
  const dayAsked = useValue(VALUES.dayAsked) === true;

  // A finished day or a new stage fills the screen, once, after the check-in itself has played.
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const [moment, setMoment] = useState<MomentKind | null>(null);
  const last = useRef({ done, due, stage: pet.stage });
  const dayShown = useRef(false);
  useEffect(() => {
    const now = { done, due, stage: pet.stage };
    const kind = momentFor(last.current, now);
    last.current = now;
    if (!kind || settings.hidden || (kind === 'dayDone' && dayShown.current)) return;
    if (done >= due) dayShown.current = true;
    setTimeout(() => setMoment(kind), MOMENT_DELAY);
  }, [done, due, pet.stage, settings.hidden]);

  const [closed, setClosed] = useState<BubbleKind[]>([]);

  const kind = bubbleFor(
    {
      hour,
      focusRunning: run !== null,
      inSeason: season !== null && season.from <= today,
      habits,
      welcomeBack: pet.mood === 'welcomeBack',
      forNow: forNowClosed ? null : forNowKind(hour, level, parseCounts(savedCounts)),
      slip: slip !== null,
      checkInDue: dayLogOn && mood === 0,
      questionDue: reflectOn && !answered,
      reviewDue,
      dayUnknown: !dayAsked && askAboutDay(persona, today),
      due,
      done,
    },
    closed,
  );
  const close = () => {
    setClosed((c) => [...c, kind]);
    // A closed suggestion stays closed for the day, also after the app restarts.
    if (kind === 'yourDay') store.setValue(VALUES.dayAsked, true);
    if (kind === 'windDown' || kind === 'rest' || kind === 'focus') store.setValue(VALUES.forNowClosed, today);
  };
  const open = (href: Href) => () => router.push(href);

  const say: Record<BubbleKind, { text: string; detail?: string; go?: string; onGo?: () => void; stay?: boolean }> = {
    focusRunning: {
      text: run && run.pausedAt === null ? t('focus.todayCard', { time: ff.clock(remainingMs(run, now)) }) : t('focus.todayCardPaused'),
      go: t('focus.open'),
      onGo: open('/focus'),
      stay: true,
    },
    season: { text: t('pause.cardBody'), go: t('pause.open'), onGo: open('/pause'), stay: true },
    start: { text: t('today.empty'), go: t('today.setUp'), onGo: open('/welcome'), stay: true },
    welcomeBack: { text: words.mood },
    windDown: { text: t('forNow.windDown.title'), go: t('forNow.windDown.go'), onGo: open('/breathe?minutes=1') },
    rest: { text: t('forNow.rest.title'), detail: t('forNow.rest.body') },
    slip: {
      text: slip?.text ?? '',
      detail: slip?.detail,
      go: slip?.tiny ? t('predict.doTiny') : undefined,
      onGo: () => {
        if (!slip) return;
        celebrate();
        checkInTiny(store, slip.habitId, today, device, Date.now());
      },
    },
    checkIn: { text: t('daylog.title'), detail: t('daylog.hint'), go: t('bubble.checkIn'), onGo: open('/daylog') },
    focus: { text: t('forNow.focus.title'), detail: t('forNow.focus.body'), go: t('forNow.focus.go'), onGo: open('/focus?minutes=25') },
    question: { text: t('bubble.question'), go: t('bubble.answer'), onGo: open('/reflect') },
    review: { text: t('review.due'), go: t('review.start'), onGo: open('/review') },
    yourDay: {
      text: t('bubble.yourDay'),
      detail: t('bubble.yourDayWhy'),
      go: t('bubble.answer'),
      onGo: () => {
        store.setValue(VALUES.dayAsked, true);
        router.push('/profile?edit=1');
      },
    },
    allDone: { text: t('today.allDone'), stay: true },
    mood: { text: pet.stage === 'seed' ? t('pet.toHatch') : words.mood, stay: true },
  };
  const said = say[kind];

  const sky = skyFor(hour, level);
  const stops = dark ? [colors.sky1, colors.skyMid, colors.sky2] : SKIES[sky];
  const share = due === 0 ? 0 : Math.min(1, done / due);
  const progress = t('today.summary', { done: f.number(done), total: f.number(due) });

  return (
    <View style={styles.hero}>
      {moment && focused ? (
        <Moment kind={moment} pet={pet} settings={settings} done={done} reduced={reduced} onClose={() => setMoment(null)} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.sky]} importantForAccessibility="no-hide-descendants" pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="today-sky" x1="0" y1="0" x2="0.35" y2="1">
              <Stop offset="0" stopColor={stops[0]} />
              <Stop offset="0.45" stopColor={stops[1]} />
              <Stop offset="1" stopColor={stops[2]} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill="url(#today-sky)" />
        </Svg>
      </View>

      <View style={styles.row}>
        {settings.hidden ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.description}
            accessibilityHint={t('pet.patHint')}
            onPress={() => {
              tick();
              onPat();
            }}
            style={styles.pet}
          >
            <Pet
              stage={pet.stage}
              mood={run && run.pausedAt === null ? 'focusing' : pet.mood}
              color={settings.color}
              traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
              size={PET}
              cue={cue}
            />
          </Pressable>
        )}
        <View style={styles.grow}>
          <Bubble text={said.text} detail={said.detail} tail={settings.hidden ? 'none' : 'left'}>
            {said.go || !said.stay ? (
              <View style={styles.keys}>
                {said.go && said.onGo ? (
                  <Button kind={kind === 'start' ? 'primary' : 'secondary'} label={said.go} onPress={said.onGo} style={styles.key} />
                ) : null}
                {said.stay ? null : <Button kind="quiet" label={said.go ? t('forNow.close') : t('bubble.ok')} onPress={close} />}
              </View>
            ) : null}
          </Bubble>
        </View>
      </View>

      {due > 0 ? (
        <View style={styles.progress}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
            style={[styles.track, { backgroundColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.75)' }]}
          >
            <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: colors.done }]} />
          </View>
          <Text style={[type.label, { color: colors.text }]} importantForAccessibility="no">
            {f.number(done)}/{f.number(due)}
          </Text>
          {charge ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('pulse.charge', { score: f.number(charge.score) })}. ${t(`pulse.level.${charge.level}`)}`}
              accessibilityHint={t('pulse.statsHint')}
              onPress={() => router.push('/health')}
              style={styles.chargeTarget}
            >
              <View style={[styles.charge, { backgroundColor: colors.surface }]}>
                <View style={[styles.dot, { backgroundColor: colors.charge }]} />
                <Text style={[type.label, { color: colors.text }]}>{t('pulse.charge', { score: f.number(charge.score) })}</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xxl, padding: space.md, gap: space.sm, minHeight: 168 },
  sky: { borderRadius: radius.xxl, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pet: { width: PET, height: PET, marginLeft: -space.sm },
  grow: { flex: 1 },
  keys: { gap: space.xs, marginTop: space.xs },
  key: { alignSelf: 'stretch' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouchTarget, paddingHorizontal: space.xs },
  track: { flex: 1, height: 14, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  chargeTarget: { minHeight: minTouchTarget, justifyContent: 'center' },
  charge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
