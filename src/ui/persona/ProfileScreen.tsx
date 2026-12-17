/**
 * Your profile: five quick questions on first open, then your picture and the portrait drawn from
 * everything you use here, what the app has noticed since, the reminders it moved and the starter packs that suit you.
 * Everything stays on your devices and in your encrypted sync.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useValue } from 'tinybase/ui-react';
import { StyleSheet, Text, View } from 'react-native';

import { needForAge } from '@/core/daylog/sleepDebt';
import { packsFor, suggestedPacks } from '@/core/habits/packs';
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
  type Persona,
} from '@/core/persona/persona';
import { fromMinutes, limitFor, SLEEP_TIMES, toMinutes, WAKE_TIMES } from '@/core/persona/setup';
import { AreaStrings } from '@/i18n/AreaStrings';
import { setHabitLimit, updateHabit } from '@/store/actions';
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
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { AiSwitch } from '@/ui/predict/AiSwitch';
import { Button, Card, Chips, Screen, SectionTitle, Toggle } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { applyPacks, missingHabits, PackCard, useClock } from '@/ui/persona/packUi';
import { PersonaCard, Portrait } from '@/ui/persona/Portrait';
import { useLearning } from '@/ui/persona/useLearning';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { TimePick } from '@/ui/time/TimePick';

const STEPS = 6;

function Questions({ start, onDone }: { start: Persona; onDone: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const limit = useHabitLimit();
  const today = useToday();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Persona>(start);
  const first = start.setOn === '';
  const suggested = useMemo(() => suggestedPacks(answers), [answers]);
  const [chosen, setChosen] = useState<string[] | null>(null);
  // Changing an answer later never adds habits unless a pack is picked.
  const picked = chosen ?? (first ? suggested.map((p) => p.id) : []);
  const set = (change: Partial<Persona>) => setAnswers((a) => ({ ...a, ...change }));

  const finish = () => {
    const persona = { ...answers, setOn: today };
    setPersona(store, persona);
    const active = habits.filter((h) => !h.archived).length;
    if (first && active <= limitFor(persona.pace)) setHabitLimit(store, limitFor(persona.pace));
    const packs = suggested.filter((p) => picked.includes(p.id));
    const added = applyPacks(store, packs, persona, t, today, habits, first ? limitFor(persona.pace) : limit);
    if (added > 0) celebrate();
    if (first) router.replace('/');
    else onDone();
  };

  return (
    <>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.step', { n: step + 1, total: STEPS })}</Text>
      {step === 0 ? (
        <Card>
          <Text style={[type.title, { color: colors.text }]}>{t('profile.q.day')}</Text>
          <TimePick
            clock
            label={t('profile.q.wake')}
            value={toMinutes(answers.wake)}
            onChange={(m) => set({ wake: fromMinutes(m) })}
            quick={WAKE_TIMES.map(toMinutes)}
            min={0}
            max={24 * 60 - 1}
          />
          <TimePick
            clock
            label={t('profile.q.sleep')}
            value={toMinutes(answers.sleep)}
            onChange={(m) => set({ sleep: fromMinutes(m) })}
            quick={SLEEP_TIMES.map(toMinutes)}
            min={0}
            max={24 * 60 - 1}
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
          <TimePick
            name={t('profile.q.need')}
            value={answers.sleepNeed}
            onChange={(sleepNeed) => set({ sleepNeed })}
            quick={[420, 450, 480, 540]}
            min={SLEEP_NEED_MIN}
            max={SLEEP_NEED_MAX}
          />
        </Card>
      ) : null}
      {step === 5 ? (
        <>
          <Card>
            <Text style={[type.title, { color: colors.text }]}>{t('profile.result.title')}</Text>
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
    case 'lateLow':
      text = t('profile.notice.lateLow');
      why = t('profile.why.lateLow', {
        low: f.number(Math.round(insight.low * 10) / 10),
        others: f.number(Math.round(insight.others * 10) / 10),
      });
      break;
    case 'hrvLow':
      text = t('profile.notice.hrvLow');
      why = t('profile.why.hrvLow', {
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
  const signals = useSignals();
  const bodyMoves = useMoves();
  const today = useToday();
  const limit = useHabitLimit();
  const clock = useClock();
  const duration = useDuration();
  const learning = useLearning();
  const predictOff = useValue(VALUES.predictOff) === true;
  const insights = useMemo(
    () =>
      learning?.learn({ habits, checkIns, logs, sessions, dayLogs, moves: bodyMoves, sleepNeed: persona.sleepNeed, signals, today }) ?? [],
    [learning, habits, checkIns, logs, sessions, dayLogs, bodyMoves, persona.sleepNeed, signals, today],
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
      <Portrait wake={refined.wake} sleep={refined.sleep} sleepNeed={refined.sleepNeed} goals={refined.goals} />

      <SectionTitle>{t('profile.answers')}</SectionTitle>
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

      <SectionTitle info={t('profile.noticedHint')}>{t('profile.noticed')}</SectionTitle>
      <Card>
        {insights.length === 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.noticedEmpty')}</Text>
        ) : (
          <>
            {insights.map((i) => (
              <InsightRow key={i.id} insight={i} ignored={persona.ignored.includes(i.id)} habits={habits} />
            ))}
          </>
        )}
      </Card>

      <SectionTitle>{t('profile.predict')}</SectionTitle>
      <Card>
        <Toggle
          label={t('profile.predict')}
          hint={t('profile.predictHint')}
          value={!predictOff}
          onChange={(on) => (on ? store.delValue(VALUES.predictOff) : store.setValue(VALUES.predictOff, true))}
        />
        {predictOff ? null : <AiSwitch />}
      </Card>

      <SectionTitle>{t('profile.reminders')}</SectionTitle>
      <Card>
        <Toggle
          label={t('profile.autoTimes')}
          hint={t('profile.autoTimesHint')}
          value={persona.autoTimes}
          onChange={(on) => updatePersona(store, () => ({ autoTimes: on }))}
        />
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
  const hasHabits = useHabits().length > 0;
  const params = useLocalSearchParams<{ edit?: string }>();
  // A first guess at the sleep need from age, when the year of birth is known.
  const fresh = { ...DEFAULT_PERSONA, sleepNeed: needForAge(birthYear > 0 ? Number(today.slice(0, 4)) - birthYear : null) };
  const [editing, setEditing] = useState(params.edit === '1');
  const asking = !persona || editing;
  return (
    <Screen back title={t('profile.title')} scene={asking ? 'profile' : undefined} say={asking ? t('scene.profile') : undefined}>
      {asking ? (
        <>
          {persona || hasHabits ? null : <PersonaCard />}
          <Questions start={persona ?? fresh} onDone={() => setEditing(false)} />
          {!persona && hasHabits ? <Portrait wake={null} sleep={null} sleepNeed={fresh.sleepNeed} /> : null}
        </>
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
export { HealthScreen } from './Health';
