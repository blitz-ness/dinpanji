import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { FOOD_HABITS, TARGET_LIMITS, type Move } from '@/core/body/body';
import { addDays, weekday } from '@/core/dates';
import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { healthDays } from '@/core/health/health';
import { healthKeepOnZero, healthSupported, healthText, readHealth, requestHealth } from '@/health/healthConnect';
import { AreaStrings } from '@/i18n/AreaStrings';
import { createHabit, removeMove, setBodyTarget, setHealthMoves } from '@/store/actions';
import { useAppStore, useBodyTargets, useHabitLimit, useHabits, useMoves, useToday } from '@/store/hooks';
import { BodyLog } from './BodyLog';
import { BodyWeekBars } from './BodyWeekBars';
import { RestNote } from './RestNote';
import { useBodyWeek } from './useBody';
import { Button, Card, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';

function MoveRow({ move }: { move: Move }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const duration = useDuration();
  const fromHealth = move.id.startsWith('health|');
  return (
    <View style={styles.row}>
      <Text style={[type.body, styles.grow, { color: colors.text }]}>
        {`${f.weekdayName(weekday(move.day))} · ${t(`body.kind.${move.kind}`)} · ${duration(move.minutes)}`}
        {fromHealth ? ` · ${t('body.fromHealth', { store: t(`${healthText}.title`) })}` : ''}
      </Text>
      {fromHealth ? null : <Button kind="quiet" label={t('common.remove')} onPress={() => removeMove(store, move.id)} />}
    </View>
  );
}

function FoodHabits() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const today = useToday();
  const limit = useHabitLimit();
  const active = habits.filter((h) => !h.archived);
  const names = new Set(active.map((h) => h.name.toLowerCase()));
  const full = isOverLimit(active.length, limit);

  const add = (food: (typeof FOOD_HABITS)[number]) =>
    createHabit(store, {
      name: t(`body.foodHabit.${food.key}`),
      emoji: food.emoji || DEFAULT_EMOJI,
      identity: '',
      cue: '',
      place: '',
      tiny: '',
      reason: '',
      steps: [],
      health: '',
      timeOfDay: food.key === 'late' ? 'evening' : 'anytime',
      kind: food.kind,
      target: food.target,
      unit: food.kind === 'count' ? t('body.foodUnit') : '',
      schedule: { type: 'daily' },
      reminders: [],
      startDay: today,
      archived: false,
    });

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.foodHint')}</Text>
      {FOOD_HABITS.map((food) => {
        const name = t(`body.foodHabit.${food.key}`);
        const have = names.has(name.toLowerCase());
        return (
          <View key={food.key} style={styles.row}>
            <View style={styles.grow}>
              <EmblemText emoji={food.emoji} style={[type.body, { color: colors.text }]}>
                {name}
              </EmblemText>
            </View>
            {have ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.foodAdded')}</Text>
            ) : (
              <Button label={t('body.foodAdd')} disabled={full} onPress={() => add(food)} />
            )}
          </View>
        );
      })}
      {full ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.foodFull')}</Text> : null}
    </Card>
  );
}

/** When a change is made, read outside render. */
const stamp = () => Date.now();

function HealthFill() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const [note, setNote] = useState('');
  const storeName = t(`${healthText}.title`);

  const fill = async () => {
    setNote('');
    const granted = await requestHealth(['exercise']);
    if (!granted.includes('exercise')) {
      setNote(t(`${healthText}.denied`));
      return;
    }
    const days = healthDays(today);
    const minutes = (await readHealth(['exercise'], days)).exercise ?? new Map();
    const changed = setHealthMoves(
      store,
      // Where a 0 may only mean no access, it must not clear a day already filled.
      days
        .filter((d) => minutes.has(d) && !(healthKeepOnZero && minutes.get(d) === 0))
        .map((day) => ({ day, minutes: minutes.get(day) ?? 0 })),
      stamp(),
    );
    setNote(
      changed > 0 ? t('body.filled', { count: changed, n: f.number(changed), store: storeName }) : t('body.fillNone', { store: storeName }),
    );
  };

  return (
    <>
      <Button kind="quiet" label={t('body.fill', { store: storeName })} onPress={() => void fill()} />
      {note ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
          {note}
        </Text>
      ) : null}
    </>
  );
}

function BodyScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const duration = useDuration();
  const week = useBodyWeek(today);
  const targets = useBodyTargets();
  const moves = useMoves();
  const from = addDays(today, -6);
  const recent = useMemo(() => moves.filter((m) => m.day >= from && m.day <= today).reverse(), [moves, from, today]);
  const days = (n: number) => t('body.days', { count: n, n: f.number(n) });

  return (
    <Screen back title={t('body.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('body.intro')}</Text>
      <Button kind="quiet" label={t('settings.health')} onPress={() => router.push('/health')} />

      <Card>
        <BodyWeekBars week={week} />
        {healthSupported ? <HealthFill /> : null}
      </Card>

      <SectionTitle>{t('body.logTitle')}</SectionTitle>
      <Card>
        <BodyLog today={today} />
      </Card>

      <SectionTitle>{t('body.thisWeek')}</SectionTitle>
      <Card>
        {recent.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('body.nothingYet')}</Text> : null}
        {recent.map((m) => (
          <MoveRow key={m.id} move={m} />
        ))}
      </Card>

      <SectionTitle>{t('body.rest')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.restHint')}</Text>
        <Text style={[type.body, { color: colors.text }]}>
          {week.sinceRest === null ? t('body.noRest') : t('body.sinceRest', { count: week.sinceRest, n: f.number(week.sinceRest) })}
        </Text>
        <RestNote week={week} today={today} always />
      </Card>

      <SectionTitle>{t('body.food')}</SectionTitle>
      <FoodHabits />

      <SectionTitle>{t('body.targets')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.targetsHint')}</Text>
        <Stepper
          label={t('body.targetEndurance')}
          value={targets.endurance}
          onChange={(v) => setBodyTarget(store, 'endurance', v)}
          min={TARGET_LIMITS.endurance.min}
          max={TARGET_LIMITS.endurance.max}
          step={TARGET_LIMITS.endurance.step}
          format={duration}
        />
        <Stepper
          label={t('body.targetStrength')}
          value={targets.strength}
          onChange={(v) => setBodyTarget(store, 'strength', v)}
          min={TARGET_LIMITS.strength.min}
          max={TARGET_LIMITS.strength.max}
          format={days}
        />
        <Stepper
          label={t('body.targetMobility')}
          value={targets.mobility}
          onChange={(v) => setBodyTarget(store, 'mobility', v)}
          min={TARGET_LIMITS.mobility.min}
          max={TARGET_LIMITS.mobility.max}
          format={days}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});

export function BodyScreen() {
  return (
    <AreaStrings>
      <BodyScreenBody />
    </AreaStrings>
  );
}
