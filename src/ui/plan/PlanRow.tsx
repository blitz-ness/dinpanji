import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LifeArea } from '@/core/compass/compass';
import { addDays, type DayKey } from '@/core/dates';
import {
  DEFAULT_DEEP_MINUTES,
  DEFAULT_ITEM_MINUTES,
  FIRST_START,
  freeStart,
  LAST_START,
  MAX_ITEM_MINUTES,
  MAX_PLAN_TEXT,
  MIN_ITEM_MINUTES,
  quadrantOf,
  type PlanItem,
} from '@/core/plan/plan';
import { movePlanItems, removePlanItem, setPlanDone, updatePlanItem } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button, Chips, Field } from '../components';
import { useClock, useDuration } from '../format';
import { celebrate, tick } from '../motion';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';
import { TimePick } from '@/ui/time/TimePick';

export { useClock } from '../format';

/**
 * One task: a box to tick, its time and length, and a way to change it. A
 * deep work block opens the focus timer at its length.
 */
export function PlanRow({
  item,
  list,
  today,
  areas,
  bestHour,
  clash,
}: {
  item: PlanItem;
  /** The other tasks on the same day, to find a free time. */
  list: PlanItem[];
  today: DayKey;
  areas: LifeArea[];
  bestHour: number;
  clash: boolean;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const clock = useClock();
  const duration = useDuration();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [start, setStart] = useState(item.start);
  const [minutes, setMinutes] = useState(item.minutes);
  const [deep, setDeep] = useState(item.deep);
  const [areaId, setAreaId] = useState(item.areaId);
  const [urgent, setUrgent] = useState(item.urgent);
  const [important, setImportant] = useState(item.important);
  const quadrant = quadrantOf(item);
  const done = item.doneAt > 0;
  const area = areas.find((a) => a.id === item.areaId);

  const open = () => {
    setText(item.text);
    setStart(item.start);
    setMinutes(item.minutes);
    setDeep(item.deep);
    setAreaId(item.areaId);
    setUrgent(item.urgent);
    setImportant(item.important);
    setEditing(true);
  };
  const toggle = () => {
    if (done) {
      setPlanDone(store, item.id, 0);
      tick();
    } else {
      setPlanDone(store, item.id, Date.now());
      celebrate({ kind: 'done', emoji: area?.emoji ?? '🎯', name: item.text });
    }
  };
  const save = () => {
    const sorted = urgent !== undefined || important !== undefined;
    updatePlanItem(store, item.id, {
      text,
      start,
      minutes,
      deep,
      areaId: areas.some((a) => a.id === areaId) ? areaId : '',
      ...(sorted ? { urgent: urgent === true, important: important === true } : {}),
    });
    setEditing(false);
  };
  const toggleDeep = () => {
    const next = !deep;
    setDeep(next);
    if (!next) return;
    // Deep work goes in a long block at the hour the person focuses best.
    const length = minutes === DEFAULT_ITEM_MINUTES ? DEFAULT_DEEP_MINUTES : minutes;
    setMinutes(length);
    if (start < 0) {
      const others = list.filter((i) => i.id !== item.id);
      setStart(freeStart(others, bestHour * 60, length));
    }
  };

  const meta = [
    item.start >= 0 ? `${clock(item.start)}–${clock(item.start + item.minutes)}` : duration(item.minutes),
    item.deep ? t('plan.deep') : null,
    quadrant && !done ? t(`priority.${quadrant}`) : null,
    area ? `${area.emoji} ${area.name}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={done}
          accessibilityLabel={item.text}
          onPress={toggle}
          hitSlop={10}
          style={[styles.box, { borderColor: done ? colors.accent : colors.border, backgroundColor: done ? colors.accent : 'transparent' }]}
        >
          {done ? <Text style={[type.body, styles.tickMark, { color: colors.accentText }]}>✓</Text> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('plan.editHint')}
          onPress={editing ? () => setEditing(false) : open}
          style={styles.body}
        >
          <Text style={[type.body, { color: done ? colors.textMuted : colors.text }, done ? styles.doneText : null]}>{item.text}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{meta}</Text>
          {clash && !done ? <Text style={[type.caption, { color: colors.danger }]}>{t('plan.clash')}</Text> : null}
        </Pressable>
        {item.deep && !done && item.day === today ? (
          <Button label={t('plan.focus')} onPress={() => router.push({ pathname: '/focus', params: { minutes: String(item.minutes) } })} />
        ) : null}
      </View>

      {editing ? (
        <View style={[styles.editor, { borderColor: colors.border }]}>
          <Field label={t('plan.task')} value={text} onChangeText={setText} maxLength={MAX_PLAN_TEXT} />
          <Chips
            options={[
              { value: 'deep', label: t('plan.deep') },
              { value: 'timed', label: t('plan.setTime') },
              { value: 'important', label: t('priority.important') },
              { value: 'urgent', label: t('priority.urgent') },
            ]}
            selected={[
              ...(deep ? ['deep' as const] : []),
              ...(start >= 0 ? ['timed' as const] : []),
              ...(important ? ['important' as const] : []),
              ...(urgent ? ['urgent' as const] : []),
            ]}
            onToggle={(v) => {
              if (v === 'deep') toggleDeep();
              else if (v === 'urgent') setUrgent(!urgent);
              else if (v === 'important') setImportant(!important);
              else
                setStart((s) =>
                  s >= 0
                    ? -1
                    : freeStart(
                        list.filter((i) => i.id !== item.id),
                        Math.max(FIRST_START, bestHour * 60),
                        minutes,
                      ),
                );
            }}
          />
          {deep ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('plan.deepHint')}</Text> : null}
          {start >= 0 ? (
            <TimePick
              clock
              label={t('plan.start')}
              value={start}
              onChange={setStart}
              quick={[9 * 60, 11 * 60, 14 * 60, 16 * 60]}
              min={FIRST_START}
              max={LAST_START}
            />
          ) : null}
          <TimePick
            label={t('plan.length')}
            value={minutes}
            onChange={setMinutes}
            quick={[15, 30, 45, 60, 90]}
            min={MIN_ITEM_MINUTES}
            max={MAX_ITEM_MINUTES}
          />
          {areas.length > 0 ? (
            <Chips
              label={t('compass.serves')}
              radio
              options={areas.map((a) => ({ value: a.id, emoji: a.emoji, label: a.name }))}
              selected={areaId ? [areaId] : []}
              onToggle={(id) => setAreaId((cur) => (cur === id ? '' : id))}
            />
          ) : null}
          <View style={styles.buttons}>
            <Button kind="primary" label={t('plan.save')} onPress={save} disabled={!text.trim()} style={styles.grow} />
            <Button kind="quiet" label={t('common.cancel')} onPress={() => setEditing(false)} />
          </View>
          <View style={styles.buttons}>
            {item.day !== today ? (
              <Button kind="quiet" label={t('plan.toToday')} onPress={() => movePlanItems(store, [item.id], today)} />
            ) : null}
            {item.day !== addDays(today, 1) ? (
              <Button kind="quiet" label={t('plan.toTomorrow')} onPress={() => movePlanItems(store, [item.id], addDays(today, 1))} />
            ) : null}
            {item.day !== '' ? <Button kind="quiet" label={t('plan.toInbox')} onPress={() => movePlanItems(store, [item.id], '')} /> : null}
            <Button kind="danger" label={t('common.remove')} onPress={() => removePlanItem(store, item.id)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  box: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickMark: { fontWeight: '700', lineHeight: 20 },
  body: { flex: 1, minHeight: minTouchTarget, justifyContent: 'center' },
  doneText: { textDecorationLine: 'line-through' },
  editor: { gap: space.sm, borderLeftWidth: 2, paddingLeft: space.md, marginLeft: 13 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1 },
});
