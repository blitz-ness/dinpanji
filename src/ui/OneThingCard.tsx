import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { carryOver, dailyStats, MAX_DAILY_LENGTH } from '@/core/daily/daily';
import type { DayKey } from '@/core/dates';
import { setDailyDone, setDailyOne } from '@/store/actions';
import { useAppStore, useDailies, usePlanOn } from '@/store/hooks';

import { Button, Card, Chips, Field, MenuRow } from './components';
import { useClock, useFormat } from './format';
import { celebrate, tick } from './motion';
import { useOneBlock } from './plan/usePlan';
import { useColors } from './theme';
import { space, type } from './tokens';

function now(): number {
  return Date.now();
}

/**
 * Today's one thing, a single line on Today until tapped: pick it, tag it as the frog, and
 * mark it done. Yesterday's unfinished one can be carried over.
 */
export function OneThingCard({
  today,
  onDone,
  quarterAim,
  weekThing,
}: {
  today: DayKey;
  onDone?: () => void;
  quarterAim?: string | null;
  /** The one thing picked in the weekly review, as a reminder while today's is open. */
  weekThing?: string | null;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const dailies = useDailies();
  const item = dailies.find((d) => d.day === today) ?? null;
  const carry = useMemo(() => (item ? null : carryOver(dailies, today)), [dailies, item, today]);
  const stats = useMemo(() => dailyStats(dailies, today), [dailies, today]);
  const planOn = usePlanOn();
  const clock = useClock();
  const block = useOneBlock(today);
  const [editing, setEditing] = useState(false);
  const [asked, setAsked] = useState(false);
  const [draft, setDraft] = useState('');
  const [frog, setFrog] = useState(false);

  const startEdit = () => {
    setDraft(item?.text ?? '');
    setFrog(item?.frog ?? false);
    setEditing(true);
  };
  const save = () => {
    setDailyOne(store, today, draft, frog);
    setEditing(false);
    setDraft('');
    setFrog(false);
  };
  const markDone = () => {
    setDailyDone(store, today, now());
    celebrate({ kind: 'done', emoji: '🎯', name: item?.text });
    onDone?.();
  };
  const undo = () => {
    setDailyDone(store, today, 0);
    tick();
  };

  if (!item && !asked) {
    const hint = carry
      ? t('daily.carryOver', { text: carry.text, day: f.shortDate(carry.day) })
      : weekThing
        ? `${t('review.oneThingLabel')}: ${weekThing}`
        : undefined;
    return (
      <Card muted>
        <MenuRow icon="🎯" title={t('daily.title')} detail={hint} onPress={() => setAsked(true)} />
      </Card>
    );
  }

  if (!item || editing) {
    return (
      <Card>
        {quarterAim ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('daily.quarterAim', { aim: quarterAim })}</Text> : null}
        <Field
          label={t('daily.title')}
          hint={t('daily.prompt')}
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_DAILY_LENGTH}
          returnKeyType="done"
          onSubmitEditing={() => (draft.trim() ? save() : undefined)}
        />
        <Chips
          options={[{ value: 'frog', label: t('daily.frogTag') }]}
          selected={frog ? ['frog'] : []}
          onToggle={() => setFrog((v) => !v)}
        />
        {frog ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('daily.frogHint')}</Text> : null}
        <View style={styles.buttons}>
          <Button kind="primary" label={t('daily.save')} disabled={!draft.trim()} onPress={save} style={styles.grow} />
          {editing ? <Button kind="quiet" label={t('common.cancel')} onPress={() => setEditing(false)} /> : null}
        </View>
        {carry && !editing ? (
          <View style={styles.carry}>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {t('daily.carryOver', { text: carry.text, day: f.shortDate(carry.day) })}
            </Text>
            <Button label={t('daily.carryOverButton')} onPress={() => setDailyOne(store, today, carry.text, carry.frog)} />
          </View>
        ) : null}
      </Card>
    );
  }

  const done = item.doneAt > 0;
  return (
    <Card muted={done}>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {done ? t('daily.doneTitle') : item.frog ? t('daily.frogTitle') : t('daily.title')}
      </Text>
      <Text style={[type.heading, { color: colors.text }, done ? styles.doneText : null]}>{item.text}</Text>
      {quarterAim && !done ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('daily.quarterAim', { aim: quarterAim })}</Text>
      ) : null}
      {!done && item.frog ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('daily.frogHint')}</Text> : null}
      {done && stats.run > 1 ? (
        <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.accent }]}>
          {t('daily.run', { count: stats.run, n: f.number(stats.run) })}
        </Text>
      ) : null}
      {planOn && block ? <Button label={t('daily.block', { time: clock(block.start) })} onPress={block.make} /> : null}
      <View style={styles.buttons}>
        {done ? (
          <Button kind="quiet" label={t('daily.undo')} onPress={undo} />
        ) : (
          <Button kind="primary" label={t('daily.markDone')} onPress={markDone} style={styles.grow} />
        )}
        <Button kind="quiet" label={t('daily.change')} onPress={startEdit} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1 },
  carry: { gap: space.sm },
  doneText: { textDecorationLine: 'line-through' },
});
