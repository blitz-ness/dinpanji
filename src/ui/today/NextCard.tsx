import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TodayItem } from '@/core/habits/today';

import { Button, Card } from '../components';
import { useProgressText } from '../HabitRow';
import { celebrate, tick } from '../motion';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';
import { Emblem } from '@/ui/icons/Emblem';

/**
 * The one habit to do next, big enough to need no aiming: done, its tiny version, or not now.
 * A habit measured in minutes leads with the timer, since that fills it in by itself.
 */
export function NextCard({
  item,
  more,
  gentle,
  onTap,
  onTiny,
  onSkip,
}: {
  item: TodayItem;
  /** Other habits are open too, so this one can wait. */
  more: boolean;
  /** A low-Charge day: the tiny version counts fully, and says so. */
  gentle: boolean;
  onTap: (item: TodayItem) => void;
  onTiny: (item: TodayItem) => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const { habit } = item;
  const progress = useProgressText(item);
  const timed = habit.kind === 'minutes';

  const done = () => {
    const completes = habit.kind !== 'count' || (item.total?.amount ?? 0) + 1 >= habit.target;
    if (completes) celebrate();
    else tick();
    onTap(item);
  };

  return (
    <Card>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[type.label, { color: colors.warmText }]}>
          {t('today.next')}
        </Text>
        {more ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('today.skipLabel', { name: habit.name })}
            onPress={onSkip}
            style={styles.skip}
          >
            <Text style={[type.label, { color: colors.textMuted }]}>{t('today.skip')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={habit.name}
        accessibilityHint={t('today.openHint')}
        onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
        style={styles.habit}
      >
        <View style={[styles.blob, { backgroundColor: colors.warmSoft }]} importantForAccessibility="no-hide-descendants">
          <Emblem emoji={habit.emoji} size={40} />
        </View>
        <View style={styles.grow}>
          <Text style={[type.heading, { color: colors.text }]} numberOfLines={3}>
            {habit.name}
          </Text>
          {progress ? <Text style={[type.caption, { color: colors.textMuted }]}>{progress}</Text> : null}
        </View>
      </Pressable>
      {timed ? (
        <Button
          kind="primary"
          label={t('today.startTimer')}
          onPress={() => router.push({ pathname: '/focus', params: { habit: habit.id } })}
        />
      ) : null}
      <Button
        kind={timed ? 'secondary' : 'primary'}
        label={t(
          habit.kind === 'count' ? 'today.one' : habit.kind === 'avoid' ? 'today.heldBack' : timed ? 'today.alreadyDone' : 'today.done',
        )}
        onPress={done}
      />
      {habit.tiny ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('today.tinyAction', { tiny: habit.tiny })}
          onPress={() => {
            celebrate();
            onTiny(item);
          }}
          style={({ pressed }) => [styles.tiny, { backgroundColor: colors.warmSoft, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={[type.label, styles.center, { color: colors.warmText }]}>
            {gentle
              ? t('today.tinyFirst', { tiny: habit.tiny })
              : item.missedLast
                ? t('today.neverMissTwice', { tiny: habit.tiny })
                : t('today.orTiny', { tiny: habit.tiny })}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  skip: { minHeight: minTouchTarget, justifyContent: 'center', paddingLeft: space.lg, marginVertical: -space.sm },
  habit: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  blob: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, gap: 2 },
  tiny: {
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
