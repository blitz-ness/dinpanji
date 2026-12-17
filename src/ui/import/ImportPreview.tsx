import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { choosePlan, foundHabits, foundOthers, type ImportPlan, type ImportSource } from '@/core/import';
import type { ImportTargets } from '@/store/importData';
import { useHabits } from '@/store/hooks';
import { Button, Chips, Toggle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { Fold } from '@/ui/today/Fold';
import { space, type } from '@/ui/tokens';

const SOURCE_KEYS: Record<ImportSource, string> = {
  dinpanji: 'import.fromDinpanji',
  loop: 'import.fromLoop',
  habitify: 'import.fromHabitify',
  json: 'import.fromJson',
  csv: 'import.fromCsv',
};

/** What was found in the file: which habits to bring in, and which of yours each one belongs to. Nothing is saved here. */
export function ImportPreview({
  plan,
  today,
  onImport,
  onCancel,
}: {
  plan: ImportPlan;
  today: DayKey;
  onImport: (plan: ImportPlan, targets: ImportTargets) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const mine = useHabits();
  const [found] = useState(() => foundHabits(plan, today));
  const [others] = useState(() => foundOthers(plan));
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(found.map((h) => h.name)));
  const [withOthers, setWithOthers] = useState(true);
  // A habit with the name of one of yours starts out matched to it.
  const [targets, setTargets] = useState<ReadonlyMap<string, string>>(
    () => new Map(found.map(({ name }) => [name.toLowerCase(), mine.find((h) => h.name.toLowerCase() === name.toLowerCase())?.id ?? ''])),
  );

  const muted = [type.caption, { color: colors.textMuted }];
  const all = chosen.size === found.length;
  const count = (key: string, n: number) => t(key, { n: f.number(n), count: n });
  const date = (day: DayKey) => `${f.shortDate(day)} ${f.digits(Number(day.slice(0, 4)))}`;
  const total = found.reduce((sum, h) => sum + h.days, 0);

  const toggle = (name: string) => {
    const next = new Set(chosen);
    if (!next.delete(name)) next.add(name);
    setChosen(next);
  };

  return (
    <>
      <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
        {t('import.found', {
          source: t(SOURCE_KEYS[plan.source]),
          habits: count('import.habitCount', found.length),
          days: count('import.dayCount', total),
        })}
      </Text>
      {found.length > 1 ? (
        <Button
          kind="quiet"
          label={t(all ? 'import.chooseNone' : 'import.chooseAll')}
          onPress={() => setChosen(new Set(all ? [] : found.map((h) => h.name)))}
        />
      ) : null}
      {found.map(({ name, days, first, last }) => {
        const key = name.toLowerCase();
        const target = mine.find((h) => h.id === targets.get(key));
        return (
          <View key={name} style={[styles.item, { borderColor: colors.border }]}>
            <Toggle label={name} value={chosen.has(name)} onChange={() => toggle(name)} />
            <Text style={muted}>
              {first && last
                ? t('import.rowDays', { days: count('import.dayCount', days), from: date(first), to: date(last) })
                : t('import.rowEmpty')}
            </Text>
            {chosen.has(name) && mine.length > 0 ? (
              <Fold label={t('import.goesInto')} detail={target?.name ?? t('import.newHabit')}>
                <Chips
                  options={[
                    { value: '', label: t('import.newHabit') },
                    ...mine.filter((h) => !h.archived || h.id === target?.id).map((h) => ({ value: h.id, emoji: h.emoji, label: h.name })),
                  ]}
                  selected={[target?.id ?? '']}
                  onToggle={(id) => setTargets(new Map(targets).set(key, id))}
                  radio
                />
              </Fold>
            ) : null}
          </View>
        );
      })}
      {others.length > 0 ? (
        <View style={[styles.item, { borderColor: colors.border }]}>
          <Toggle label={t('import.others')} value={withOthers} onChange={setWithOthers} />
          <Text style={muted}>
            {others.map((o) => t('import.otherCount', { name: t(`import.other.${o.kind}`), n: f.number(o.count) })).join('\n')}
          </Text>
        </View>
      ) : null}
      <Button
        kind="primary"
        label={t('import.confirm')}
        disabled={chosen.size === 0 && !(withOthers && others.length > 0)}
        onPress={() => onImport(choosePlan(plan, chosen, withOthers), targets)}
      />
      <Button label={t('import.cancel')} onPress={onCancel} />
    </>
  );
}

const styles = StyleSheet.create({
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, gap: space.xs },
});
