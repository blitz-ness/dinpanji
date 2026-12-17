/**
 * The top of Today: the pet on its planet under a sky that follows the hour. The next habit is the
 * title, its button sits on the planet, and whatever else the pet has to say (a suggestion, the
 * likely slip, the review) comes as one card under it.
 *
 * Today loads this with import(), so on the web it stays out of the first load.
 */
import { Spot } from '@/ui/guide/Spot';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import type { TodayItem } from '@/core/habits/today';
import type { Charge } from '@/core/charge/charge';
import { parseCounts } from '@/core/charge/counts';
import { forNowKind } from '@/core/charge/forNow';
import { remainingMs } from '@/core/focus/focus';
import { bubbleFor, type BubbleKind } from '@/core/pet/bubble';
import { momentFor } from '@/core/pet/moment';
import { currentOrNext } from '@/core/pause/pause';
import { askAboutDay } from '@/core/persona/setup';
import { lifeHref, useLifeNow } from '@/reminders/lifeNow';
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

import { Button, Card } from '../components';
import { useFocusState, useNow } from '../focus/focusRun';
import { useFocusFormat } from '../focus/format';
import { useFormat } from '../format';
import { progressText } from '../HabitRow';
import { celebrate, tick } from '../motion';
import { Pet } from '../pet/Pet';
import type { PetCue } from '../pet/PetArt';
import { Path, Svg } from '../pet/svg';
import { usePetText } from '../pet/usePetText';
import { useSlipHint } from '../predict/Hints';
import { useCharge } from '../pulse/useCharge';
import { useColors } from '../theme';
import { maxContentWidth, minTouchTarget, palette, radius, space, type } from '../tokens';
import { skyFor } from './sky';
import { PET_ANGLE, Planet, useSpin, type Plant } from '../world/Planet';
import { Sheet } from '../world/Sheet';
import { SkyBack } from '../world/SkyBack';

const PET = 128;

const clock = () => Date.now();

export interface TodayWorldProps {
  /** Every habit for today, each with its own spot on the planet. */
  items: TodayItem[];
  next: TodayItem | null;
  /** Other habits are open too, so the planet can be turned to them. */
  more: boolean;
  /** Focus support shows its own card, so the planet leaves out the buttons. */
  quiet: boolean;
  onTap: (item: TodayItem) => void;
  onTiny: (item: TodayItem) => void;
  /** The person turned the planet to this habit. */
  onPick: (id: string) => void;
  /** The arrows: the habit before or after this one in the day. */
  onStep: (step: 1 | -1) => void;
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

export function TodayWorld({
  items,
  next,
  more,
  quiet,
  onTap,
  onTiny,
  onPick,
  onStep,
  today,
  hour,
  habits,
  done,
  due,
  reviewDue,
  predictOn,
  cue,
  onPat,
  onLevel,
}: TodayWorldProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const ff = useFocusFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const pet = usePet();
  const settings = usePetSettings();
  const words = usePetText(pet, settings.name);
  const charge = useCharge(today);
  const level = charge?.level ?? null;
  useEffect(() => onLevel(level), [onLevel, level]);

  // The check-in and the evening question have their own turn on the card.
  const asked = useLifeNow().ask;
  const log = asked === 'dayLog' || asked === 'reflect' ? null : asked;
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

  // A finished day or a new stage takes over from the habit's own celebration, once.
  const last = useRef({ done, due, stage: pet.stage });
  const dayShown = useRef(false);
  useEffect(() => {
    const now = { done, due, stage: pet.stage };
    const big = momentFor(last.current, now);
    last.current = now;
    if (big === 'grew' && !settings.hidden) celebrate({ kind: 'grew' });
    if (big === 'dayDone' && !dayShown.current) {
      dayShown.current = true;
      celebrate({ kind: 'dayDone', done });
    }
  }, [done, due, pet.stage, settings.hidden]);

  const [closed, setClosed] = useState<BubbleKind[]>([]);
  // Closing one area's question leaves room for the next area's, later in the day.
  const [logClosed, setLogClosed] = useState<typeof log>(null);

  const kind = bubbleFor(
    {
      hour,
      focusRunning: run !== null,
      inSeason: season !== null && season.from <= today,
      habits,
      welcomeBack: pet.mood === 'welcomeBack',
      forNow: forNowClosed ? null : forNowKind(hour, level, parseCounts(savedCounts)),
      slip: slip !== null,
      logDue: log !== null && log !== logClosed,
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
    if (kind === 'log') setLogClosed(log);
    else setClosed((c) => [...c, kind]);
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
        celebrate({ kind: 'done', emoji: slip.emoji, name: slip.tiny });
        checkInTiny(store, slip.habitId, today, device, clock());
      },
    },
    log: log ? { text: t(`asks.${log}.title`), detail: t(`asks.${log}.body`), go: t('asks.go'), onGo: open(lifeHref(log)) } : { text: '' },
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

  const { width, height } = useWindowDimensions();
  const plants = useMemo<Plant[]>(() => items.map((i) => ({ id: i.habit.id, emoji: i.habit.emoji, done: i.done })), [items]);
  const radiusOf = Math.min(250, Math.max(190, width * 0.56));
  const tall = Math.min(620, Math.max(520, height - 190));
  const [walk, setWalk] = useState(0);
  const act: PetCue = walk > 0 && walk >= cue.n ? { act: 'dance', n: cue.n + walk * 1000 } : cue;

  const habit = next?.habit;
  const timed = habit?.kind === 'minutes';
  const nextProgress = next ? progressText(next, t, f) : '';
  const empty = habits === 0;
  const running = kind === 'focusRunning';
  const canSpin = more && !quiet && !running;
  const spin = useSpin({ plants, nextId: habit?.id ?? null, radius: radiusOf, canSpin, onTurn: () => setWalk((n) => n + 1), onPick });
  const title = empty ? t('world.start') : running ? said.text : habit ? habit.name : t('world.done');
  const finish = () => {
    if (!next) return;
    if (next.habit.kind !== 'count' || (next.total?.amount ?? 0) + 1 >= next.habit.target)
      celebrate({ kind: 'done', emoji: next.habit.emoji, name: next.habit.name });
    else tick();
    onTap(next);
  };
  const main = empty
    ? { label: t('today.setUp'), go: open('/welcome') }
    : running
      ? { label: t('focus.open'), go: open('/focus') }
      : !next
        ? { label: t('world.galaxy'), go: open('/trends') }
        : timed
          ? { label: t('today.startTimer'), go: () => router.push({ pathname: '/focus', params: { habit: next.habit.id } }) }
          : {
              label: t(next.habit.kind === 'count' ? 'today.one' : next.habit.kind === 'avoid' ? 'today.heldBack' : 'today.done'),
              go: finish,
            };
  // These three are told by the planet itself; everything else the pet has to say goes under it.
  const told = kind === 'start' || kind === 'focusRunning' || kind === 'allDone' || kind === 'mood';
  const sky = skyFor(hour, level);
  const progress = t('today.summary', { done: f.number(done), total: f.number(due) });
  // Where the pet's feet touch the planet, a little to the left of the top.
  const lean = ((next || empty ? PET_ANGLE : 0) * Math.PI) / 180;
  const top = tall - radiusOf * 1.12;
  // The arrows float just off the planet's edge, one on each side.
  const edge = Math.min(width / 2 - space.sm, radiusOf + space.xl);
  const shoulder = top + radiusOf - Math.sqrt(Math.max(0, (radiusOf + 46) ** 2 - (edge - TURN / 2) ** 2)) - TURN / 2;

  return (
    <View>
      <View style={[styles.hero, { height: tall }]} {...spin.handlers}>
        <SkyBack sky={sky} />
        <View style={styles.words}>
          <View style={styles.row}>
            {due > 0 ? (
              <Text accessibilityLabel={progress} style={[type.label, styles.pill, styles.white]}>
                {f.number(done)}/{f.number(due)}
              </Text>
            ) : null}
            {charge ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('pulse.charge', { score: f.number(charge.score) })}. ${t(`pulse.level.${charge.level}`)}`}
                accessibilityHint={t('pulse.statsHint')}
                onPress={open('/health')}
                hitSlop={8}
              >
                <Text style={[type.label, styles.pill, styles.white]}>{t('pulse.charge', { score: f.number(charge.score) })}</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            disabled={!habit}
            accessibilityRole={habit ? 'button' : undefined}
            accessibilityHint={habit ? t('today.openHint') : undefined}
            onPress={() => habit && router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
          >
            <Text numberOfLines={3} style={[type.display, styles.center, styles.white]}>
              {title}
            </Text>
          </Pressable>
          {nextProgress && !running ? (
            <Text numberOfLines={2} style={[type.label, styles.center, styles.white]}>
              {nextProgress}
            </Text>
          ) : null}
        </View>

        <View style={[styles.planet, { top, left: width / 2 - radiusOf }]}>
          <Planet spin={spin} radius={radiusOf} />
        </View>
        {settings.hidden ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.description}
            accessibilityHint={t('pet.patHint')}
            onPress={() => {
              tick();
              onPat();
            }}
            style={[
              styles.pet,
              {
                left: width / 2 + radiusOf * Math.sin(lean) - PET / 2,
                top: top + radiusOf * (1 - Math.cos(lean)) - PET * 0.92,
                transform: [{ rotate: `${(lean * 180) / Math.PI}deg` }],
              },
            ]}
          >
            <Pet
              stage={pet.stage}
              mood={run && run.pausedAt === null ? 'focusing' : pet.mood}
              color={settings.color}
              traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
              size={PET}
              cue={act}
            />
          </Pressable>
        )}

        {canSpin ? (
          <>
            <Turn label={t('world.previous')} left={width / 2 - edge} top={shoulder} onPress={() => onStep(-1)} />
            <Turn flip label={t('world.next')} left={width / 2 + edge - TURN} top={shoulder} onPress={() => onStep(1)} />
          </>
        ) : null}

        {quiet ? null : (
          <Spot id="main" style={styles.keys}>
            <Button kind="primary" label={main.label} onPress={main.go} />
            {next && !running ? (
              <View style={styles.others}>
                {timed ? <Small label={t('today.alreadyDone')} onPress={finish} /> : null}
                {next.habit.tiny ? (
                  <Small
                    label={t('world.tiny')}
                    detail={next.habit.tiny}
                    onPress={() => {
                      celebrate({ kind: 'done', emoji: next.habit.emoji, name: next.habit.tiny });
                      onTiny(next);
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </Spot>
        )}
        <Sheet />
      </View>

      {told ? null : (
        <View style={styles.said}>
          <Card>
            <Text accessibilityLiveRegion="polite" style={[type.heading, { color: colors.text }]}>
              {said.text}
            </Text>
            {said.detail ? <Text style={[type.caption, { color: colors.textMuted }]}>{said.detail}</Text> : null}
            <View style={styles.row}>
              {said.go && said.onGo ? <Button label={said.go} onPress={said.onGo} style={styles.grow} /> : null}
              {said.stay ? null : <Button kind="quiet" label={said.go ? t('forNow.close') : t('bubble.ok')} onPress={close} />}
            </View>
          </Card>
        </View>
      )}
    </View>
  );
}

const TURN = 48;

/** A round key with an arrow that bends along the planet: turns it one habit on. */
function Turn({
  label,
  left,
  top,
  flip = false,
  onPress,
}: {
  label: string;
  left: number;
  top: number;
  flip?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.turn, { left, top, opacity: pressed ? 0.6 : 1, transform: [{ scaleX: flip ? -1 : 1 }] }]}
    >
      <Svg width={26} height={26} viewBox="0 0 24 24">
        <Path
          d="M20 7Q10 6.5 5 17M4 9.5l.6 8 7.4-2.600"
          stroke="#FFFFFF"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Pressable>
  );
}

/** A white pill on the planet for what is also possible; `detail` is the smaller line under it. */
function Small({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}: ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.small, { opacity: pressed ? 0.75 : 1 }]}
    >
      <Text style={[type.label, styles.center, styles.ink]}>{label}</Text>
      {detail ? (
        <Text numberOfLines={2} style={[type.caption, styles.center, styles.ink]}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden' },
  words: {
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pill: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: radius.lg,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  white: { color: '#FFFFFF' },
  ink: { color: palette.light.text },
  center: { textAlign: 'center' },
  grow: { flex: 1 },
  planet: { position: 'absolute' },
  turn: {
    position: 'absolute',
    width: TURN,
    height: TURN,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pet: { position: 'absolute', width: PET, height: PET, transformOrigin: 'bottom' },
  keys: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 34,
    paddingHorizontal: space.lg,
    gap: space.md,
    width: '100%',
    maxWidth: 480,
    marginHorizontal: 'auto',
  },
  others: { flexDirection: 'row', gap: space.sm },
  small: {
    flex: 1,
    minHeight: minTouchTarget + 4,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: space.md,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  said: { width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', paddingHorizontal: space.lg },
});
