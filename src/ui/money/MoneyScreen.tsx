import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { monthOf, MONEY_HABITS, previousMonth, type MonthKey } from '@/core/money/money';
import { AreaStrings } from '@/i18n/AreaStrings';
import { createHabit } from '@/store/actions';
import { useAppStore, useHabitLimit, useHabits, useMoneyMonths, useToday } from '@/store/hooks';
import { Button, Card, Choice, Screen, SectionTitle } from '@/ui/components';
import { MonthLook, useMonthName } from './MonthLook';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';

function MoneyHabits() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const today = useToday();
  const limit = useHabitLimit();
  const active = habits.filter((h) => !h.archived);
  const names = new Set(active.map((h) => h.name.toLowerCase()));
  const full = isOverLimit(active.length, limit);

  const add = (money: (typeof MONEY_HABITS)[number]) =>
    createHabit(store, {
      name: t(`money.habit.${money.key}`),
      emoji: money.emoji || DEFAULT_EMOJI,
      identity: '',
      cue: '',
      place: '',
      tiny: '',
      reason: '',
      steps: [],
      health: '',
      timeOfDay: money.key === 'track' ? 'evening' : 'anytime',
      kind: 'check',
      target: 1,
      unit: '',
      schedule: money.schedule,
      reminders: [],
      startDay: today,
      archived: false,
    });

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.habitsHint')}</Text>
      {MONEY_HABITS.map((money) => {
        const name = t(`money.habit.${money.key}`);
        const have = names.has(name.toLowerCase());
        return (
          <View key={money.key} style={styles.row}>
            <View style={styles.grow}>
              <EmblemText emoji={money.emoji} style={[type.body, { color: colors.text }]}>
                {name}
              </EmblemText>
              <Text style={[type.caption, { color: colors.textMuted }]}>{t(`money.habitWhy.${money.key}`)}</Text>
            </View>
            {have ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.added')}</Text>
            ) : (
              <Button label={t('money.add')} disabled={full} onPress={() => add(money)} />
            )}
          </View>
        );
      })}
      {full ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.full')}</Text> : null}
    </Card>
  );
}

function MoneyScreenBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const today = useToday();
  const months = useMoneyMonths();
  const monthName = useMonthName();
  const thisMonth = monthOf(today);
  const [month, setMonth] = useState<MonthKey>(previousMonth(thisMonth));
  const past = useMemo(() => [...months].reverse().slice(0, 12), [months]);

  return (
    <Screen back title={t('money.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('money.intro')}</Text>

      <SectionTitle>{t('money.habits')}</SectionTitle>
      <MoneyHabits />

      <SectionTitle>{t('money.look')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.lookHint')}</Text>
        <Choice<MonthKey>
          options={[
            { value: previousMonth(thisMonth), label: monthName(previousMonth(thisMonth)) },
            { value: thisMonth, label: monthName(thisMonth) },
          ]}
          value={month}
          onChange={setMonth}
        />
        <MonthLook key={month} month={month} />
      </Card>

      <SectionTitle>{t('money.past')}</SectionTitle>
      <Card>
        {past.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('money.nonePast')}</Text> : null}
        {past.map((m) => (
          <View key={m.month} style={styles.past}>
            <Text style={[type.caption, { color: colors.textMuted }]}>{monthName(m.month)}</Text>
            {m.well ? <Text style={[type.body, { color: colors.text }]}>{t('money.wellShort', { text: m.well })}</Text> : null}
            {m.regret ? <Text style={[type.body, { color: colors.text }]}>{t('money.regretShort', { text: m.regret })}</Text> : null}
            {m.change ? <Text style={[type.body, { color: colors.text }]}>{t('money.changeShort', { text: m.change })}</Text> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
  past: { gap: space.xs },
});

export function MoneyScreen() {
  return (
    <AreaStrings>
      <MoneyScreenBody />
    </AreaStrings>
  );
}
