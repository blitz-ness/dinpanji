import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { quadrantOf, type PlanItem, type Quadrant } from '@/core/plan/plan';
import { updatePlanItem } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button } from '../components';
import { useColors } from '../theme';
import { Fold } from '../today/Fold';
import { radius, space, type } from '../tokens';

const ROWS: { key: Quadrant; important: boolean; urgent: boolean }[][] = [
  [
    { key: 'first', important: true, urgent: true },
    { key: 'plan', important: true, urgent: false },
  ],
  [
    { key: 'short', important: false, urgent: true },
    { key: 'drop', important: false, urgent: false },
  ],
];

/** The 7 Habits' urgent and important grid: one tap puts each open task of the day in its square, and the list follows. */
export function PriorityMap({ list }: { list: PlanItem[] }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  // Sorting again walks through every task; until then only the ones never sorted are asked about.
  const [again, setAgain] = useState<string[] | null>(null);
  // A task with a time already has its place in the day.
  const open = list.filter((i) => i.doneAt === 0 && i.start < 0);
  if (open.length < 2) return null;
  const next = again ? open.find((i) => again.includes(i.id)) : open.find((i) => quadrantOf(i) === null);

  return (
    <Fold label={t('priority.title')}>
      <Text accessibilityLiveRegion="polite" style={[type.bodyStrong, { color: colors.text }]}>
        {next ? t('priority.where', { name: next.text }) : t('priority.sorted')}
      </Text>
      <View style={styles.map}>
        {ROWS.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((q) => {
              const here = open.filter((item) => item.id !== next?.id && quadrantOf(item) === q.key);
              return (
                <Pressable
                  key={q.key}
                  accessibilityRole="button"
                  accessibilityLabel={[t(`priority.${q.key}`), t(`priority.${q.key}Hint`), ...here.map((item) => item.text)].join(', ')}
                  disabled={!next}
                  onPress={() => {
                    if (!next) return;
                    updatePlanItem(store, next.id, { important: q.important, urgent: q.urgent });
                    if (again) setAgain(again.length > 1 ? again.filter((id) => id !== next.id) : null);
                  }}
                  style={({ pressed }) => [
                    styles.cell,
                    { backgroundColor: q.key === 'first' ? colors.accentSoft : colors.surfaceMuted, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Text style={[type.label, { color: colors.text }]}>{t(`priority.${q.key}`)}</Text>
                  <Text style={[type.caption, { color: colors.textMuted }]}>{t(`priority.${q.key}Hint`)}</Text>
                  {here.map((item) => (
                    <Text key={item.id} numberOfLines={2} style={[type.caption, { color: colors.text }]}>
                      {`• ${item.text}`}
                    </Text>
                  ))}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {next ? null : <Button kind="quiet" label={t('priority.again')} onPress={() => setAgain(open.map((i) => i.id))} />}
    </Fold>
  );
}

const styles = StyleSheet.create({
  map: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.xs },
  cell: { flex: 1, minHeight: 104, borderRadius: radius.md, padding: space.md, gap: 2 },
});
