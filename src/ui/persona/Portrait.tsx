/**
 * Who you are, as the app sees it: the persona card, then a card for every part of the app with something to say. See core/persona/portrait.
 */
import { router, type Href } from 'expo-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Goal } from '@/core/persona/persona';
import { cardSides, portrait, SHAPE, type Aspect, type AspectKey, type Chronotype, type Fact } from '@/core/persona/portrait';
import type { DayPart } from '@/core/habits/stats';
import {
  useBooks,
  useCheckIns,
  useContacts,
  useDayLogs,
  useFocusSessions,
  useHabits,
  useLogs,
  useMoves,
  usePet,
  useReadDays,
  useToday,
} from '@/store/hooks';
import { useComputerDays, useSignals } from '@/store/signals';
import { useVitals } from '@/store/vitals';
import { Avatar } from '@/ui/avatar/Avatar';
import { AvatarPicker } from '@/ui/avatar/AvatarPicker';
import { MAX_NAME, setName, useName } from '@/ui/avatar/store';
import type { WorkData } from '@/ui/balance/WorkFeed';
import { Button, Chevron, Field, ICON_INSET, IconSquare, List, MenuRow, SectionTitle } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { Icon, type IconName } from '@/ui/nav/Icon';
import { Circle, Path, Svg } from '@/ui/pet/svg';
import { useColors } from '@/ui/theme';
import { SkyBack } from '@/ui/world/SkyBack';
import { minTouchTarget, radius, space, type, type Sky, type Tint } from '@/ui/tokens';

const LOOK: Record<AspectKey, { icon: IconName; tint: Tint; href: Href }> = {
  habits: { icon: 'sprout', tint: 'green', href: '/habit/new' },
  rhythm: { icon: 'energy', tint: 'orange', href: '/' },
  sleep: { icon: 'reflect', tint: 'indigo', href: '/daylog' },
  movement: { icon: 'body', tint: 'teal', href: '/body' },
  work: { icon: 'balance', tint: 'blue', href: '/balance' },
  health: { icon: 'health', tint: 'pink', href: '/health' },
  focus: { icon: 'focus', tint: 'orange', href: '/focus' },
  mind: { icon: 'daylog', tint: 'pink', href: '/daylog' },
  screens: { icon: 'attention', tint: 'grey', href: '/health' },
  people: { icon: 'people', tint: 'teal', href: '/people' },
  reading: { icon: 'reading', tint: 'blue', href: '/reading' },
};

const WHITE = '#FFFFFF';
const CHART = 220;
const MIDDLE = CHART / 2;
const REACH = 76;

/** A point on spoke `i`, `share` of the way out; the first spoke points up. */
function spoke(i: number, share: number): [number, number] {
  const angle = (i / SHAPE.length) * 2 * Math.PI - Math.PI / 2;
  return [MIDDLE + Math.cos(angle) * share * REACH, MIDDLE + Math.sin(angle) * share * REACH];
}

const outline = (share: (i: number) => number) =>
  `M${SHAPE.map((_, i) =>
    spoke(i, share(i))
      .map((v) => v.toFixed(1))
      .join(' '),
  ).join('L')}Z`;

function Shape({ aspects }: { aspects: readonly Aspect[] }) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const parts = SHAPE.map((key) => aspects.find((a) => a.key === key)!);
  const known = parts.filter((p) => p.score !== null);
  if (known.length < 3) return null;
  return (
    <View style={styles.part}>
      <Text style={[type.label, { color: colors.textMuted }]}>{t('portrait.shape')}</Text>
      <View style={styles.chart} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
        <Svg width={CHART} height={CHART} viewBox={`0 0 ${CHART} ${CHART}`}>
          {[1, 2 / 3, 1 / 3].map((ring) => (
            <Path
              key={ring}
              d={outline(() => ring)}
              fill={ring === 1 ? colors.surfaceMuted : 'none'}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {/* A part with nothing read sits at the middle, with no dot. */}
          <Path
            d={outline((i) => parts[i]!.score ?? 0)}
            fill={colors.charge}
            fillOpacity={0.3}
            stroke={colors.charge}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          {parts.map((p, i) => {
            const [x, y] = spoke(i, p.score ?? 0);
            return p.score === null ? null : <Circle key={p.key} cx={x} cy={y} r={5} fill={colors.charge} />;
          })}
        </Svg>
        {parts.map((p, i) => {
          const [x, y] = spoke(i, 1.28);
          return (
            <View key={p.key} style={[styles.vertex, { left: x - 12, top: y - 12 }]}>
              <Icon name={LOOK[p.key].icon} color={p.score === null ? colors.control : colors.text} size={24} />
            </View>
          );
        })}
      </View>
      <View style={styles.legend}>
        {parts.map((p) => (
          <View key={p.key} style={styles.key} accessible>
            <View style={styles.keyIcon}>
              <Icon name={LOOK[p.key].icon} color={colors.textMuted} size={20} />
            </View>
            <Text style={[type.label, styles.grow, { color: colors.text }]}>{t(`portrait.part.${p.key}`)}</Text>
            <Text style={[type.label, { color: p.score === null ? colors.textMuted : colors.text }]}>
              {p.score === null ? '–' : f.percent(p.score)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function useFactText(): (fact: Fact) => string {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  return ({ unit, value }) => {
    if (unit === 'text') return String(value);
    if (unit === 'part') return t(`dayPart.${value as DayPart}`);
    const n = Number(value);
    const one = f.number(Math.round(n * 10) / 10);
    if (unit === 'weekday') return f.weekdayName(n);
    if (unit === 'percent') return f.percent(n);
    if (unit === 'minutes') return duration(Math.round(n));
    if (unit === 'outOf5') return t('portrait.outOf5', { n: one });
    if (unit === 'kg') return t('trendsBody.kg', { kg: one });
    if (unit === 'bpm' || unit === 'ms') return t(`portrait.${unit}`, { n: f.number(Math.round(n)) });
    return f.number(Math.round(n));
  };
}

/** One part of the person's life in a sentence; a tap opens the figures behind it. */
function AspectRow({ aspect }: { aspect: Aspect }) {
  const { t } = useTranslation();
  const colors = useColors();
  const text = useFactText();
  const [open, setOpen] = useState(false);
  const look = LOOK[aspect.key];
  const name = t(`portrait.part.${aspect.key}`);
  const note = t(`portrait.note.${aspect.key}.${aspect.note}`);
  return (
    <View style={styles.aspect}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${note}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.5 : 1 }]}
      >
        <IconSquare tint={look.tint}>
          <Icon name={look.icon} color="#FFFFFF" size={21} />
        </IconSquare>
        <View style={styles.grow}>
          <Text style={[type.bodyStrong, { color: colors.text }]}>{name}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{note}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Chevron color={colors.control} size={17} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.facts}>
          {aspect.facts.map((fact) => (
            <View key={fact.key} accessible style={[styles.fact, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[type.heading, { color: colors.text }]} numberOfLines={2}>
                {text(fact)}
              </Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>{t(`portrait.fact.${fact.key}`)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const SKY: Record<Chronotype, Sky> = { early: 'dawn', day: 'day', night: 'night' };

/**
 * The persona card: who this is, what they're after, what they're good at, what is hard right now
 * and the shape of it all. The sky behind the name follows when they're awake.
 */
export function PersonaCard({
  chronotype = null,
  aspects = [],
  goals = [],
}: {
  chronotype?: Chronotype | null;
  aspects?: readonly Aspect[];
  goals?: readonly Goal[];
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const trait = usePet().trait;
  const name = useName();
  const [editing, setEditing] = useState(false);
  const { strong, hard } = cardSides(aspects);
  const kind = chronotype ? t(`portrait.type.${chronotype}`) : null;
  const who = kind && trait ? t('portrait.kind', { type: kind, trait: t(`trait.${trait}`) }) : kind;
  const side = (title: string, notes: string[], icon: IconName, tint: string) =>
    notes.length === 0 ? null : (
      <View style={styles.part}>
        <Text style={[type.label, { color: colors.textMuted }]}>{title}</Text>
        {notes.map((note) => (
          <View key={note} style={styles.line}>
            <Icon name={icon} color={tint} size={22} />
            <Text style={[type.body, styles.grow, { color: colors.text }]}>{t(`portrait.note.${note}`)}</Text>
          </View>
        ))}
      </View>
    );
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.top}>
        {/* Twice as tall as the header, so the words only ever sit on the sky's deep upper half. */}
        <View style={styles.sky}>
          <SkyBack sky={chronotype ? SKY[chronotype] : 'dusk'} orb={false} />
        </View>
        <View style={styles.ring}>
          <Avatar size={92} />
        </View>
        <View style={styles.grow}>
          <Text accessibilityRole="header" style={[type.title, { color: WHITE }]} numberOfLines={2}>
            {name || t('portrait.you')}
          </Text>
          {who ? <Text style={[type.bodyStrong, { color: WHITE }]}>{who}</Text> : null}
        </View>
      </View>
      <View style={styles.inside}>
        {goals.length > 0 ? (
          <View style={styles.part}>
            <Text style={[type.label, { color: colors.textMuted }]}>{t('portrait.goals')}</Text>
            <View style={styles.goals}>
              {goals.map((g) => (
                <Text key={g} style={[type.label, styles.goal, { color: colors.accent, backgroundColor: colors.accentSoft }]}>
                  {t(`profile.goal.${g}`)}
                </Text>
              ))}
            </View>
          </View>
        ) : null}
        {side(t('portrait.strong'), strong, 'check', colors.done)}
        {side(t('portrait.hard'), hard, 'bolt', colors.warm)}
        <Shape aspects={aspects} />
        <Button kind="quiet" label={t(editing ? 'portrait.done' : 'portrait.edit')} onPress={() => setEditing((e) => !e)} />
        {editing ? (
          <>
            <Field label={t('portrait.name')} value={name} onChangeText={setName} maxLength={MAX_NAME} autoComplete="given-name" />
            <AvatarPicker />
          </>
        ) : null}
      </View>
    </View>
  );
}

const WorkFeed = lazy(() => import('@/ui/balance/area').then((m) => ({ default: m.WorkFeed })));

interface PortraitProps {
  /** Null before the profile is set up, as is `sleep`. */
  wake: string | null;
  sleep: string | null;
  sleepNeed: number;
  goals?: readonly Goal[];
}

/** The whole portrait. The work-life code loads on demand; here it would land in every page's first load on the web. */
export function Portrait(props: PortraitProps) {
  return (
    <Suspense fallback={null}>
      <WorkFeed>{(work) => <FullPortrait {...props} {...work} />}</WorkFeed>
    </Suspense>
  );
}

function FullPortrait({ wake, sleep, sleepNeed, goals, work, burnout }: PortraitProps & WorkData) {
  const { t } = useTranslation();
  const habits = useHabits();
  const checkIns = useCheckIns();
  const logs = useLogs();
  const sessions = useFocusSessions();
  const dayLogs = useDayLogs();
  const moves = useMoves();
  const signals = useSignals();
  const vitals = useVitals();
  const computers = useComputerDays();
  const contacts = useContacts();
  const readDays = useReadDays();
  const books = useBooks();
  const today = useToday();
  const { chronotype, aspects } = useMemo(
    () =>
      portrait({
        habits,
        checkIns,
        logs,
        sessions,
        dayLogs,
        moves,
        signals,
        vitals,
        work,
        burnout,
        computers,
        contacts,
        readDays,
        books,
        wake,
        sleep,
        sleepNeed,
        today,
      }),
    [
      habits,
      checkIns,
      logs,
      sessions,
      dayLogs,
      moves,
      signals,
      vitals,
      work,
      burnout,
      computers,
      contacts,
      readDays,
      books,
      wake,
      sleep,
      sleepNeed,
      today,
    ],
  );
  const known = aspects.filter((a) => a.note !== null);
  const unknown = aspects.filter((a) => a.note === null);
  return (
    <>
      <PersonaCard chronotype={chronotype} aspects={aspects} goals={goals} />
      {known.length > 0 ? (
        <>
          <SectionTitle info={t('portrait.unknownInfo')}>{t('portrait.known')}</SectionTitle>
          <List inset={ICON_INSET}>
            {known.map((a) => (
              <AspectRow key={a.key} aspect={a} />
            ))}
          </List>
        </>
      ) : null}
      {unknown.length > 0 ? (
        <>
          <SectionTitle info={t('portrait.unknownInfo')}>{t('portrait.unknown')}</SectionTitle>
          <List inset={ICON_INSET}>
            {unknown.map((a) => (
              <MenuRow
                key={a.key}
                icon={
                  <IconSquare tint={LOOK[a.key].tint}>
                    <Icon name={LOOK[a.key].icon} color="#FFFFFF" size={21} />
                  </IconSquare>
                }
                title={t(`portrait.part.${a.key}`)}
                detail={t(`portrait.from.${a.key}`)}
                onPress={() => router.push(LOOK[a.key].href)}
              />
            ))}
          </List>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, overflow: 'hidden' },
  top: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, paddingVertical: space.xl },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: '200%' },
  ring: { borderWidth: 4, borderColor: WHITE, borderRadius: radius.full },
  inside: { padding: space.lg, gap: space.lg },
  part: { gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  goal: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.sm, overflow: 'hidden' },
  chart: { width: CHART, height: CHART, alignSelf: 'center' },
  vertex: { position: 'absolute', width: 24, height: 24 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm },
  keyIcon: { width: 20 },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexGrow: 1, flexBasis: '40%' },
  grow: { flex: 1 },
  aspect: { paddingVertical: space.sm, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: ICON_INSET - 32, minHeight: minTouchTarget },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fact: { flexGrow: 1, flexBasis: 110, borderRadius: radius.md, padding: space.md, gap: 2 },
});
