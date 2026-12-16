/**
 * Starter pack pieces shared by the profile and health screens: adding a
 * pack, and the card that shows one.
 */
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { DayKey } from '@/core/dates';
import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { packHabits, type StarterPack } from '@/core/habits/packs';
import type { Habit } from '@/core/habits/types';
import type { Persona } from '@/core/persona/persona';
import type { AreaKey } from '@/core/persona/setup';
import {
  createHabit,
  setAttentionOn,
  setBodyOn,
  setCompassOn,
  setDayLogOn,
  setCalmOn,
  setEnergyOn,
  setHabitLimit,
  setMoneyOn,
  setPeopleOn,
  setPlanOn,
  setReadingOn,
  setReflectOn,
} from '@/store/actions';
import { useAppStore, useToday } from '@/store/hooks';
import { Button, Card } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';

type AnyStore = ReturnType<typeof useAppStore>;

export const AREA_SETTERS: Record<AreaKey, (store: AnyStore, on: boolean) => void> = {
  dayLog: setDayLogOn,
  energy: setEnergyOn,
  calm: setCalmOn,
  compass: setCompassOn,
  plan: setPlanOn,
  body: setBodyOn,
  attention: setAttentionOn,
  reflect: setReflectOn,
  reading: setReadingOn,
  money: setMoneyOn,
  people: setPeopleOn,
};

/** "06:30" shown in the person's digits. */
export function useClock(): (time: string) => string {
  const f = useFormat();
  return (time) => f.time(Number(time.slice(0, 2)), Number(time.slice(3, 5)));
}

/** The habits in a pack that aren't already there, by name. */
export function missingHabits(pack: StarterPack, persona: Persona, t: (key: string) => string, today: DayKey, habits: readonly Habit[]) {
  const names = new Set(habits.filter((h) => !h.archived).map((h) => h.name.trim().toLowerCase()));
  return packHabits(pack, persona, t, today).filter((h) => !names.has(h.name.trim().toLowerCase()));
}

/**
 * Adds a pack: its missing habits, its areas turned on, and the habit limit
 * raised just enough to fit, since adding the pack was the person's choice.
 */
export function applyPacks(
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

/** A starter pack: what it is, its habits with their reminder times, and a way to pick or add it. */
export function PackCard({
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
      <EmblemText emoji={pack.emoji} style={[type.bodyStrong, { color: colors.text }]}>
        {t(`packs.${pack.id}.name`)}
      </EmblemText>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`packs.${pack.id}.about`)}</Text>
      {habits.map((h) => (
        <EmblemText key={h.name} emoji={h.emoji} style={[type.caption, { color: colors.text }]}>
          {`${h.name} · ${clock(h.reminders[0] ?? '')}`}
        </EmblemText>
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
