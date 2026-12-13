import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { clashes, dayList, inboxOf, leftovers, MAX_PLAN_TEXT, workload } from '@/core/plan/plan';
import { addPlanItem, movePlanItems } from '@/store/actions';
import { useAppStore, useAreas, useCompassOn, useDailies, usePlanCap, usePlanItems } from '@/store/hooks';

import { Button, Card, Field } from '../components';
import { useDuration, useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { PlanRow } from './PlanRow';
import { useBestHour } from './usePlan';

/**
 * Today's plan on the Today screen: the frog first, the day's tasks and
 * blocks, how full the day is, and a field to add one more.
 */
export function PlanCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const duration = useDuration();
  const items = usePlanItems();
  const cap = usePlanCap();
  const compassOn = useCompassOn();
  const areas = useAreas();
  const dailies = useDailies();
  const best = useBestHour(today);
  const [draft, setDraft] = useState('');

  const list = useMemo(() => dayList(items, today), [items, today]);
  const overlap = useMemo(() => clashes(list.filter((i) => i.doneAt === 0)), [list]);
  const load = useMemo(() => workload(items, today, cap), [items, today, cap]);
  const left = useMemo(() => leftovers(items, today), [items, today]);
  const inboxCount = useMemo(() => inboxOf(items).length, [items]);
  const frog = dailies.find((d) => d.day === today && d.frog && d.doneAt === 0);
  const shownAreas = compassOn ? areas : [];

  const add = () => {
    if (addPlanItem(store, draft, today, Date.now())) setDraft('');
  };

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('plan.today')}</Text>
      {frog ? <Text style={[type.body, { color: colors.text }]}>{t('plan.frogFirst', { text: frog.text })}</Text> : null}

      {list.length > 0 ? (
        <Text style={[type.caption, { color: load.over ? colors.danger : colors.textMuted }]}>
          {load.over
            ? t('plan.overCap', { planned: duration(load.planned), cap: duration(cap) })
            : t('plan.load', { planned: duration(load.planned), cap: duration(cap) })}
        </Text>
      ) : null}

      {list.map((item) => (
        <PlanRow key={item.id} item={item} list={list} today={today} areas={shownAreas} bestHour={best.hour} clash={overlap.has(item.id)} />
      ))}

      <Field
        label={t('plan.add')}
        value={draft}
        onChangeText={setDraft}
        maxLength={MAX_PLAN_TEXT}
        returnKeyType="done"
        blurOnSubmit={false}
        onSubmitEditing={add}
        placeholder={t('plan.addPlaceholder')}
      />

      {left.length > 0 ? (
        <View style={styles.row}>
          <Text style={[type.caption, styles.grow, { color: colors.textMuted }]}>
            {t('plan.leftover', { count: left.length, n: f.number(left.length) })}
          </Text>
          <Button
            label={t('plan.moveToToday')}
            onPress={() =>
              movePlanItems(
                store,
                left.map((i) => i.id),
                today,
              )
            }
          />
        </View>
      ) : null}

      <Button
        kind="quiet"
        label={inboxCount > 0 ? t('plan.openWithInbox', { n: f.number(inboxCount) }) : t('plan.open')}
        onPress={() => router.push('/plan')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  grow: { flex: 1, minWidth: 160 },
});
