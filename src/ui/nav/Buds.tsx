import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';

import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { useAreas, type BudName } from './areas';
import { Icon } from './Icon';

// Each area's card loads only once its bud is opened, so Today stays quick.
const DayLogCard = lazy(() => import('@/ui/DayLogCard').then((m) => ({ default: m.DayLogCard })));
const EnergyCard = lazy(() => import('@/ui/energy/area').then((m) => ({ default: m.EnergyCard })));
const CalmCard = lazy(() => import('@/ui/calm/area').then((m) => ({ default: m.CalmCard })));
const PlanCard = lazy(() => import('@/ui/plan/area').then((m) => ({ default: m.PlanCard })));
const BodyCard = lazy(() => import('@/ui/body/area').then((m) => ({ default: m.BodyCard })));
const AttentionCard = lazy(() => import('@/ui/attention/area').then((m) => ({ default: m.AttentionCard })));
const BalanceCard = lazy(() => import('@/ui/balance/area').then((m) => ({ default: m.BalanceCard })));
const ReadingCard = lazy(() => import('@/ui/reading/area').then((m) => ({ default: m.ReadingCard })));
const ReflectCard = lazy(() => import('@/ui/reflect/area').then((m) => ({ default: m.ReflectCard })));

function BudCard({ name, today }: { name: BudName; today: DayKey }) {
  switch (name) {
    case 'daylog':
      return <DayLogCard key={today} today={today} />;
    case 'energy':
      return <EnergyCard />;
    case 'calm':
      return <CalmCard />;
    case 'plan':
      return <PlanCard today={today} />;
    case 'body':
      return <BodyCard today={today} />;
    case 'attention':
      return <AttentionCard today={today} />;
    case 'balance':
      return <BalanceCard today={today} />;
    case 'reading':
      return <ReadingCard today={today} />;
    case 'reflect':
      return <ReflectCard today={today} />;
  }
}

/**
 * The areas that are on, as one row of buds on Today: a drawn icon and one word each.
 * A tap opens that area's card under the row, and a second tap folds it away.
 * `asked` opens a bud from elsewhere, such as its tile in the Garden.
 */
export function Buds({ today, hour, asked }: { today: DayKey; hour: number; asked?: string }) {
  const { t } = useTranslation();
  const colors = useColors();
  const buds = useAreas().filter((a) => a.on && a.bud);
  const [open, setOpen] = useState<BudName | null>(() => (asked && buds.some((b) => b.bud === asked) ? (asked as BudName) : null));
  // Only a new ask opens a bud; the list changing on its own leaves the choice alone.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked && buds.some((b) => b.bud === asked)) setOpen(asked as BudName);
  }

  if (buds.length === 0) return null;
  const shown = open && buds.some((b) => b.bud === open) ? open : null;

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {buds.map((area) => {
          const name = area.bud as BudName;
          const on = shown === name;
          // Tonight's question waits from 6 in the evening, as its card used to.
          const waiting = name === 'reflect' && hour >= 18;
          const label = t(`nav.${area.key}`);
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={waiting ? t('nav.waiting', { name: label }) : label}
              accessibilityState={{ expanded: on }}
              onPress={() => setOpen(on ? null : name)}
              style={styles.bud}
            >
              <View
                style={[
                  styles.blob,
                  { backgroundColor: on ? colors.accent : colors.accentSoft, borderColor: on ? colors.accentEdge : 'transparent' },
                ]}
              >
                <Icon name={area.icon} color={on ? colors.accentText : colors.accent} size={26} />
                {waiting && !on ? <View style={[styles.dot, { backgroundColor: colors.warm, borderColor: colors.background }]} /> : null}
              </View>
              <Text style={[type.caption, styles.word, { color: on ? colors.text : colors.textMuted, fontWeight: on ? '700' : '400' }]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {shown ? (
        <Suspense fallback={null}>
          <BudCard name={shown} today={today} />
        </Suspense>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { gap: space.sm, paddingRight: space.lg },
  bud: { alignItems: 'center', gap: space.xs, minWidth: 64 },
  blob: { width: 52, height: 52, borderRadius: radius.full, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  word: { textAlign: 'center' },
  dot: { position: 'absolute', top: 0, right: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
});
