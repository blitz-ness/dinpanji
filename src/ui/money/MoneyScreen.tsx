import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { DEFAULT_EMOJI, isOverLimit } from '@/core/habits/habit';
import { monthOf, MONEY_HABITS, previousMonth, type MonthKey } from '@/core/money/money';
import { AreaStrings } from '@/i18n/AreaStrings';
import { createHabit } from '@/store/actions';
import { useAppStore, useHabitLimit, useHabits, useMoneyMonths, useToday } from '@/store/hooks';
import { Card, Choice, IconKey, List, Screen, SectionTitle } from '@/ui/components';
import { OneLineNote } from '../OneLineNote';
import { AutoSave } from './AutoSave';
import { LifeHours } from './LifeHours';
import { MonthLook, useMonthName } from './MonthLook';
import { Icon } from '@/ui/nav/Icon';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { Emblem } from '@/ui/icons/Emblem';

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
    <>
      <List inset={48}>
        {MONEY_HABITS.map((money) => {
          const name = t(`money.habit.${money.key}`);
          const have = names.has(name.toLowerCase());
          return (
            <View key={money.key} style={styles.row}>
              <Emblem emoji={money.emoji} size={34} />
              <Text style={[type.body, styles.grow, { color: colors.text }]}>{name}</Text>
              <IconKey
                label={have ? `${name}. ${t('money.added')}` : `${t('money.add')}: ${name}`}
                disabled={have || full}
                onPress={() => add(money)}
              >
                {() => <Icon name={have ? 'check' : 'plus'} color={have ? colors.done : colors.accent} size={22} bold />}
              </IconKey>
            </View>
          );
        })}
      </List>
      {full ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('money.full')}</Text> : null}
    </>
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
    <Screen back title={t('money.title')} scene="money" say={t('scene.money')} info={t('money.intro')}>
      <SectionTitle>{t('money.habits')}</SectionTitle>
      <MoneyHabits />

      <SectionTitle info={t('enough.info')}>{t('enough.title')}</SectionTitle>
      <OneLineNote kind="enough" />

      <LifeHours />
      <AutoSave />

      <SectionTitle>{t('money.look')}</SectionTitle>
      <Card>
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

      {past.length > 0 ? (
        <>
          <SectionTitle>{t('money.past')}</SectionTitle>
          <List>
            {past.map((m) => (
              <View key={m.month} style={styles.past}>
                <Text style={[type.label, { color: colors.text }]}>{monthName(m.month)}</Text>
                {m.well ? <Text style={[type.body, { color: colors.text }]}>{t('money.wellShort', { text: m.well })}</Text> : null}
                {m.regret ? <Text style={[type.body, { color: colors.text }]}>{t('money.regretShort', { text: m.regret })}</Text> : null}
                {m.change ? <Text style={[type.body, { color: colors.text }]}>{t('money.changeShort', { text: m.change })}</Text> : null}
              </View>
            ))}
          </List>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  grow: { flex: 1 },
  past: { gap: space.xs, paddingVertical: space.md },
});

export function MoneyScreen() {
  return (
    <AreaStrings>
      <MoneyScreenBody />
    </AreaStrings>
  );
}
