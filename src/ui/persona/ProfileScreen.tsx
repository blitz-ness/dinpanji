/**
 * Your profile: five quick questions on first open, then what the app has
 * noticed since, the reminders it moved and the starter packs that suit you.
 * Everything stays on your devices and in your encrypted sync.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { needForAge } from '@/core/daylog/sleepDebt';
import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { packHabits, packsFor, suggestedPacks, type StarterPack } from '@/core/habits/packs';
import type { Habit } from '@/core/habits/types';
import type { Insight } from '@/core/persona/learn';
import {
  BEST_TIMES,
  DAY_TYPES,
  DEFAULT_PERSONA,
  GOALS,
  MAX_GOALS,
  PACES,
  SLEEP_NEED_MAX,
  SLEEP_NEED_MIN,
  SLEEP_NEED_STEP,
  type Persona,
} from '@/core/persona/persona';
import { areasFor, limitFor, SLEEP_TIMES, WAKE_TIMES, type AreaKey } from '@/core/persona/setup';
import { AreaStrings } from '@/i18n/AreaStrings';
import {
  createHabit,
  setAttentionOn,
  setBodyOn,
  setCompassOn,
  setDayLogOn,
  setHabitLimit,
  setMoneyOn,
  setPeopleOn,
  setPlanOn,
  setReadingOn,
  setReflectOn,
  updateHabit,
} from '@/store/actions';
import {
  useAppStore,
  useBirthYear,
  useCheckIns,
  useDayLogs,
  useFocusSessions,
  useHabitLimit,
  useHabits,
  useLogs,
  useMoves,
  useToday,
} from '@/store/hooks';
import { setInsightIgnored, setPersona, updatePersona, usePersona } from '@/store/persona';
import { Button, Card, Chips, Choice, Screen, SectionTitle } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { useLearning } from '@/ui/persona/useLearning';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

type AnyStore = ReturnType<typeof useAppStore>;

const AREA_SETTERS: Record<AreaKey, (store: AnyStore, on: boolean) => void> = {
  dayLog: setDayLogOn,
  compass: setCompassOn,
  plan: setPlanOn,
  body: setBodyOn,
  attention: setAttentionOn,
  reflect: setReflectOn,
  reading: setReadingOn,
  money: setMoneyOn,
  people: setPeopleOn,
};

const STEPS = 6;

/** "06:30" shown in the person's digits. */
function useClock(): (time: string) => string {
  const f = useFormat();
  return (time) => f.time(Number(time.slice(0, 2)), Number(time.slice(3, 5)));
}

/** The habits in a pack that aren't already there, by name. */
function missingHabits(pack: StarterPack, persona: Persona, t: (key: string) => string, today: DayKey, habits: readonly Habit[]) {
  const names = new Set(habits.filter((h) => !h.archived).map((h) => h.name.trim().toLowerCase()));
  return packHabits(pack, persona, t, today).filter((h) => !names.has(h.name.trim().toLowerCase()));
}

/**
 * Adds a pack: its missing habits, its areas turned on, and the habit limit
 * raised just enough to fit, since adding the pack was the person's choice.
 */
function applyPacks(
  store: AnyStore,
  packs: readonly StarterPack[],
  persona: Persona,
  t: (key: string) => string,
  today: DayKey,
  habits: readonly Habit[],
  limit: number,
): number {
  let added = 0;
  const all = [...habits];
  store.transaction(() => {
    for (const pack of packs) {
      for (const area of pack.areas) AREA_SETTERS[area](store, true);
      for (const habit of missingHabits(pack, persona, t, today, all)) {
        const id = createHabit(store, habit);
        all.push({ ...habit, id, order: 0 });
        added += 1;
      }
    }
    const active = all.filter((h) => !h.archived).length;
    if (active > limit) setHabitLimit(store, Math.min(MAX_HABIT_LIMIT, active));
  });
  return added;
}

function Questions({ start, onDone }: { start: Persona; onDone: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const limit = useHabitLimit();
  const today = useToday();
  const clock = useClock();
  const duration = useDuration();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Persona>(start);
  const first = start.setOn === '';
  const suggested = useMemo(() => suggestedPacks(answers), [answers]);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const picked = chosen ?? suggested.map((p) => p.id);
  const areas = areasFor(answers);
  const set = (change: Partial<Persona>) => setAnswers((a) => ({ ...a, ...change }));

  const finish = () => {
    const persona = { ...answers, setOn: today };
    setPersona(store, persona);
    for (const area of areas) AREA_SETTERS[area](store, true);
    const active = habits.filter((h) => !h.archived).length;
    if (first && active <= limitFor(persona.pace)) setHabitLimit(store, limitFor(persona.pace));
    const packs = suggested.filter((p) => picked.includes(p.id));
    const added = applyPacks(store, packs, persona, t, today, habits, first ? limitFor(persona.pace) : limit);
    if (added > 0) celebrate();
    if (first) router.replace('/');
    else onDone();
  };

  const needOptions: { value: number; label: string }[] = [];
  for (let m = SLEEP_NEED_MIN; m <= SLEEP_NEED_MAX; m += SLEEP_NEED_STEP) needOptions.push({ value: m, label: duration(m) });

  return (
    <>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.step', { n: step + 1, total: STEPS })}</Text>
      {step === 0 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.day')}</Text>
          <Chips<string>
            radio
            label={t('profile.q.wake')}
            options={WAKE_TIMES.map((w) => ({ value: w, label: clock(w) }))}
            selected={[answers.wake]}
            onToggle={(wake) => set({ wake })}
          />
          <Chips<string>
            radio
            label={t('profile.q.sleep')}
            options={SLEEP_TIMES.map((s) => ({ value: s, label: clock(s) }))}
            selected={[answers.sleep]}
            onToggle={(sleep) => set({ sleep })}
          />
        </Card>
      ) : null}
      {step === 1 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.best')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.q.bestHint')}</Text>
          <Chips
            radio
            options={BEST_TIMES.map((b) => ({ value: b, label: t(`profile.best.${b}`) }))}
            selected={[answers.best]}
            onToggle={(best) => set({ best })}
          />
          <Chips
            radio
            label={t('profile.q.dayType')}
            options={DAY_TYPES.map((d) => ({ value: d, label: t(`profile.dayType.${d}`) }))}
            selected={[answers.day]}
            onToggle={(day) => set({ day })}
          />
        </Card>
      ) : null}
      {step === 2 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.goals')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.q.goalsHint', { max: MAX_GOALS })}</Text>
          <Chips
            options={GOALS.filter((g) => answers.goals.length < MAX_GOALS || answers.goals.includes(g)).map((g) => ({
              value: g,
              label: t(`profile.goal.${g}`),
            }))}
            selected={answers.goals}
            onToggle={(g) => set({ goals: answers.goals.includes(g) ? answers.goals.filter((x) => x !== g) : [...answers.goals, g] })}
          />
        </Card>
      ) : null}
      {step === 3 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.pace')}</Text>
          {PACES.map((p) => (
            <View key={p} style={styles.option}>
              <Button kind={answers.pace === p ? 'primary' : 'secondary'} label={t(`profile.pace.${p}`)} onPress={() => set({ pace: p })} />
              <Text style={[type.caption, { color: colors.textMuted }]}>{t(`profile.paceHint.${p}`, { n: limitFor(p) })}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {step === 4 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.need')}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.q.needHint')}</Text>
          <Chips<number> radio options={needOptions} selected={[answers.sleepNeed]} onToggle={(sleepNeed) => set({ sleepNeed })} />
        </Card>
      ) : null}
      {step === 5 ? (
        <>
          <Card>
            <Text style={[type.title, { color: colors.text }]}>{t('profile.result.title')}</Text>
            {areas.length > 0 ? (
              <Text style={[type.body, { color: colors.text }]}>
                {t('profile.result.areas', { list: areas.map((a) => t(`areaSettings.${a}`)).join(', ') })}
              </Text>
            ) : null}
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.result.later')}</Text>
          </Card>
          {suggested.length > 0 ? <SectionTitle>{t('profile.result.packs')}</SectionTitle> : null}
          {suggested.map((pack) => (
            <PackCard
              key={pack.id}
              pack={pack}
              persona={answers}
              selected={picked.includes(pack.id)}
              onToggle={() => setChosen(picked.includes(pack.id) ? picked.filter((x) => x !== pack.id) : [...picked, pack.id])}
            />
          ))}
        </>
      ) : null}
      <View style={styles.nav}>
        {step > 0 ? <Button kind="quiet" label={t('profile.back')} onPress={() => setStep(step - 1)} /> : null}
        {step < STEPS - 1 ? (
          <Button kind="primary" label={t('profile.next')} onPress={() => setStep(step + 1)} />
        ) : (
          <Button kind="primary" label={first ? t('profile.setUp') : t('profile.save')} onPress={finish} />
        )}
      </View>
      {first && step === 0 ? <Button kind="quiet" label={t('profile.skip')} onPress={() => router.replace('/habit/new')} /> : null}
    </>
  );
}

/** A starter pack: what it is, its habits with their reminder times, and a way to pick or add it. */
function PackCard({
  pack,
  persona,
  selected,
  onToggle,
  onAdd,
  have,
}: {
  pack: StarterPack;
  persona: Persona;
  selected?: boolean;
  onToggle?: () => void;
  onAdd?: () => void;
  have?: boolean;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const today = useToday();
  const clock = useClock();
  const habits = packHabits(pack, persona, t, today);
  return (
    <Card muted={onToggle ? !selected : false}>
      <Text style={[type.body, { color: colors.text }]}>{`${pack.emoji} ${t(`packs.${pack.id}.name`)}`}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`packs.${pack.id}.about`)}</Text>
      {habits.map((h) => (
        <Text key={h.name} style={[type.caption, { color: colors.text }]}>
          {`${h.emoji} ${h.name} · ${clock(h.reminders[0] ?? '')}`}
        </Text>
      ))}
      {onToggle ? (
        <Button
          kind={selected ? 'primary' : 'secondary'}
          label={selected ? t('profile.packOn') : t('profile.packPick')}
          onPress={onToggle}
        />
      ) : have ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.packHave')}</Text>
      ) : (
        <Button label={t('profile.packAdd')} onPress={onAdd ?? (() => undefined)} />
      )}
    </Card>
  );
}

function InsightRow({ insight, ignored, habits }: { insight: Insight; ignored: boolean; habits: readonly Habit[] }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const f = useFormat();
  const clock = useClock();
  const duration = useDuration();
  let text = '';
  let why = '';
  switch (insight.kind) {
    case 'start':
      text = t('profile.notice.start', { time: clock(insight.time) });
      why = t('profile.why.days', { count: insight.days, n: f.number(insight.days) });
      break;
    case 'end':
      text = t('profile.notice.end', { time: clock(insight.time) });
      why = t('profile.why.days', { count: insight.days, n: f.number(insight.days) });
      break;
    case 'focus':
      text = t('profile.notice.focus', { part: t(`dayPart.${insight.part}`).toLowerCase() });
      why = t('profile.why.sessions', { count: insight.sessions, n: f.number(insight.sessions) });
      break;
    case 'flow':
      text = t('profile.notice.flow', { part: t(`dayPart.${insight.part}`).toLowerCase() });
      why = t('profile.why.rated', { count: insight.rated, n: f.number(insight.rated) });
      break;
    case 'slip': {
      const habit = habits.find((h) => h.id === insight.habitId);
      text = t('profile.notice.slip', { day: f.weekdayName(insight.weekday), name: habit?.name ?? '' });
      why = t('profile.why.slip', { rate: f.percent(insight.rate), others: f.percent(insight.others) });
      break;
    }
    case 'tiny':
      text = t('profile.notice.tiny');
      why = t('profile.why.tiny', { share: f.percent(insight.share) });
      break;
    case 'energy':
      text = t('profile.notice.energy', { best: f.weekdayName(insight.best), worst: f.weekdayName(insight.worst) });
      why = t('profile.why.logs', { count: insight.logs, n: f.number(insight.logs) });
      break;
    case 'sleep':
      text = t('profile.notice.sleep', { time: duration(insight.minutes) });
      why = t('profile.why.logs', { count: insight.logs, n: f.number(insight.logs) });
      break;
    case 'rebound':
      text = t('profile.notice.rebound', { time: duration(insight.minutes) });
      why = t('profile.why.rebound', { count: insight.times, n: f.number(insight.times) });
      break;
    case 'shortLow':
      text = t('profile.notice.shortLow');
      why = t('profile.why.shortLow', {
        low: f.number(Math.round(insight.low * 10) / 10),
        others: f.number(Math.round(insight.others * 10) / 10),
      });
      break;
    case 'active':
      text = t('profile.notice.active');
      why = t('profile.why.active', { week: duration(insight.minutes), usual: duration(insight.usual) });
      break;
    case 'need':
      text = t('profile.notice.need', { time: duration(insight.minutes) });
      why = t('profile.why.need', { count: insight.days, n: f.number(insight.days) });
      break;
  }
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Text style={[type.body, { color: ignored ? colors.textMuted : colors.text }, ignored ? styles.struck : null]}>{text}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>{why}</Text>
      </View>
      <Button
        kind="quiet"
        label={ignored ? t('profile.useAgain') : t('profile.notRight')}
        onPress={() => setInsightIgnored(store, insight.id, !ignored)}
      />
    </View>
  );
}

function ProfileView({ persona, onEdit }: { persona: Persona; onEdit: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const checkIns = useCheckIns();
  const logs = useLogs();
  const sessions = useFocusSessions();
  const dayLogs = useDayLogs();
  const bodyMoves = useMoves();
  const today = useToday();
  const limit = useHabitLimit();
  const clock = useClock();
  const duration = useDuration();
  const learning = useLearning();
  const insights = useMemo(
    () => learning?.learn({ habits, checkIns, logs, sessions, dayLogs, moves: bodyMoves, sleepNeed: persona.sleepNeed, today }) ?? [],
    [learning, habits, checkIns, logs, sessions, dayLogs, bodyMoves, persona.sleepNeed, today],
  );
  const refined = useMemo(() => learning?.refine(persona, insights) ?? persona, [learning, persona, insights]);
  const packs = useMemo(() => packsFor(refined), [refined]);

  const undo = (habitId: string, from: string) => {
    const habit = habits.find((h) => h.id === habitId);
    store.transaction(() => {
      if (habit) updateHabit(store, { ...habit, reminders: from ? [from] : [] });
      updatePersona(store, (p) => ({
        pinned: [...new Set([...p.pinned, habitId])],
        moves: p.moves.filter((m) => m.habitId !== habitId),
      }));
    });
  };

  return (
    <>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>
          {t('profile.summary.day', { wake: clock(refined.wake), sleep: clock(refined.sleep) })}
        </Text>
        <Text style={[type.body, { color: colors.text }]}>
          {t('profile.summary.best', {
            best: t(`profile.best.${refined.best}`).toLowerCase(),
            day: t(`profile.dayType.${refined.day}`).toLowerCase(),
          })}
        </Text>
        {refined.goals.length > 0 ? (
          <Text style={[type.body, { color: colors.text }]}>
            {t('profile.summary.goals', { list: refined.goals.map((g) => t(`profile.goal.${g}`).toLowerCase()).join(', ') })}
          </Text>
        ) : null}
        <Text style={[type.body, { color: colors.text }]}>
          {t('profile.summary.pace', { pace: t(`profile.pace.${refined.pace}`).toLowerCase(), need: duration(refined.sleepNeed) })}
        </Text>
        <Button kind="quiet" label={t('profile.edit')} onPress={onEdit} />
      </Card>

      <SectionTitle>{t('profile.noticed')}</SectionTitle>
      <Card>
        {insights.length === 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.noticedEmpty')}</Text>
        ) : (
          <>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.noticedHint')}</Text>
            {insights.map((i) => (
              <InsightRow key={i.id} insight={i} ignored={persona.ignored.includes(i.id)} habits={habits} />
            ))}
          </>
        )}
      </Card>

      <SectionTitle>{t('profile.reminders')}</SectionTitle>
      <Card>
        <Choice<'on' | 'off'>
          label={t('profile.autoTimes')}
          options={[
            { value: 'on', label: t('profile.on') },
            { value: 'off', label: t('profile.off') },
          ]}
          value={persona.autoTimes ? 'on' : 'off'}
          onChange={(v) => updatePersona(store, () => ({ autoTimes: v === 'on' }))}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.autoTimesHint')}</Text>
        {persona.moves.map((m) => {
          const habit = habits.find((h) => h.id === m.habitId);
          if (!habit) return null;
          return (
            <View key={`${m.habitId}-${m.day}`} style={styles.row}>
              <Text style={[type.body, styles.grow, { color: colors.text }]}>
                {t('profile.moved', { name: `${habit.emoji} ${habit.name}`, from: m.from ? clock(m.from) : '—', to: clock(m.to) })}
              </Text>
              <Button kind="quiet" label={t('profile.undo')} onPress={() => undo(m.habitId, m.from)} />
            </View>
          );
        })}
      </Card>

      <SectionTitle>{t('profile.packs')}</SectionTitle>
      {packs.map((pack) => {
        const have = missingHabits(pack, refined, t, today, habits).length === 0;
        return (
          <PackCard
            key={pack.id}
            pack={pack}
            persona={refined}
            have={have}
            onAdd={() => {
              if (applyPacks(store, [pack], refined, t, today, habits, limit) > 0) celebrate();
            }}
          />
        );
      })}
    </>
  );
}

function ProfileBody() {
  const { t } = useTranslation();
  const persona = usePersona();
  const birthYear = useBirthYear();
  const today = useToday();
  const params = useLocalSearchParams<{ edit?: string }>();
  // A first guess at the sleep need from age, when the year of birth is known.
  const fresh = { ...DEFAULT_PERSONA, sleepNeed: needForAge(birthYear > 0 ? Number(today.slice(0, 4)) - birthYear : null) };
  const [editing, setEditing] = useState(params.edit === '1');
  return (
    <Screen back title={t('profile.title')}>
      {!persona || editing ? (
        <Questions start={persona ?? fresh} onDone={() => setEditing(false)} />
      ) : (
        <ProfileView persona={persona} onEdit={() => setEditing(true)} />
      )}
    </Screen>
  );
}

export default function ProfileScreen() {
  return (
    <AreaStrings>
      <ProfileBody />
    </AreaStrings>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  option: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1, gap: space.xs },
  struck: { textDecorationLine: 'line-through' },
});

// The daily keeper loads this same chunk, so the profile code is shared without landing in every page.
export { dailyLearning } from './daily';
