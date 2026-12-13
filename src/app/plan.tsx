import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { addDays } from '@/core/dates';
import { clashes, dayList, inboxOf, MAX_CAP_MINUTES, MAX_PLAN_TEXT, MIN_CAP_MINUTES, workload, type PlanItem } from '@/core/plan/plan';
import { addPlanItem, movePlanItems, removePlanItem, setPlanCap } from '@/store/actions';
import { useAppStore, useAreas, useCompassOn, usePlanCap, usePlanItems, useToday } from '@/store/hooks';
import { Button, Card, Field, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { PlanRow, useClock } from '@/ui/plan/PlanRow';
import { useBestHour } from '@/ui/plan/usePlan';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

function InboxItem({ item }: { item: PlanItem }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  return (
    <View style={styles.inboxItem}>
      <Text style={[type.body, { color: colors.text }]}>{item.text}</Text>
      <View style={styles.buttons}>
        <Button label={t('plan.toToday')} onPress={() => movePlanItems(store, [item.id], today)} />
        <Button kind="quiet" label={t('plan.toTomorrow')} onPress={() => movePlanItems(store, [item.id], addDays(today, 1))} />
        <Button kind="quiet" label={t('common.remove')} onPress={() => removePlanItem(store, item.id)} />
      </View>
    </View>
  );
}

function PlanScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const tomorrow = addDays(today, 1);
  const items = usePlanItems();
  const cap = usePlanCap();
  const compassOn = useCompassOn();
  const areas = useAreas();
  const duration = useDuration();
  const clock = useClock();
  const best = useBestHour(today);
  const [draft, setDraft] = useState('');

  const inbox = useMemo(() => inboxOf(items), [items]);
  const todayList = useMemo(() => dayList(items, today), [items, today]);
  const tomorrowList = useMemo(() => dayList(items, tomorrow), [items, tomorrow]);
  const shownAreas = compassOn ? areas : [];

  const capture = () => {
    if (addPlanItem(store, draft, '', Date.now())) setDraft('');
  };

  const day = (list: PlanItem[], key: string, title: string) => {
    const load = workload(items, key, cap);
    const overlap = clashes(list.filter((i) => i.doneAt === 0));
    return (
      <>
        <SectionTitle>{title}</SectionTitle>
        <Card>
          {list.length === 0 ? (
            <Text style={[type.body, { color: colors.textMuted }]}>{t('plan.empty')}</Text>
          ) : (
            <Text style={[type.caption, { color: load.over ? colors.danger : colors.textMuted }]}>
              {load.over
                ? t('plan.overCap', { planned: duration(load.planned), cap: duration(cap) })
                : t('plan.load', { planned: duration(load.planned), cap: duration(cap) })}
            </Text>
          )}
          {list.map((item) => (
            <PlanRow
              key={item.id}
              item={item}
              list={list}
              today={today}
              areas={shownAreas}
              bestHour={best.hour}
              clash={overlap.has(item.id)}
            />
          ))}
        </Card>
      </>
    );
  };

  return (
    <Screen back title={t('plan.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('plan.intro')}</Text>

      <SectionTitle>{t('plan.inbox')}</SectionTitle>
      <Card>
        <Field
          label={t('plan.capture')}
          hint={t('plan.captureHint')}
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_PLAN_TEXT}
          returnKeyType="done"
          blurOnSubmit={false}
          onSubmitEditing={capture}
        />
        <Button label={t('plan.captureButton')} disabled={!draft.trim()} onPress={capture} />
        {inbox.length === 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('plan.inboxEmpty')}</Text>
        ) : (
          inbox.map((item) => <InboxItem key={item.id} item={item} />)
        )}
      </Card>

      {day(todayList, today, t('plan.todayTitle'))}
      {day(tomorrowList, tomorrow, t('plan.tomorrowTitle'))}

      <SectionTitle>{t('plan.settings')}</SectionTitle>
      <Card>
        <Stepper
          label={t('plan.cap')}
          value={cap}
          onChange={(v) => setPlanCap(store, v)}
          min={MIN_CAP_MINUTES}
          max={MAX_CAP_MINUTES}
          step={30}
          format={duration}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('plan.capHint')}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {best.learned
            ? t('plan.bestLearned', { time: clock(best.hour * 60) })
            : t('plan.bestDefault', { time: clock(best.hour * 60), n: f.number(5) })}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  inboxItem: { gap: space.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

export default function PlanScreen() {
  return (
    <AreaStrings>
      <PlanScreenBody />
    </AreaStrings>
  );
}
