/**
 * Putting habits in your own order: hold the grip and drag, or tap a habit for its up and down keys.
 * Dragging past a heading moves the habit to that part of the day. Each move is saved at once. See ADR 79.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';

import { moveSlot, placesOf, slotsOf, type Slot } from '@/core/habits/arrange';
import type { Habit } from '@/core/habits/types';
import { arrangeByReminder, arrangeHabits } from '@/store/actions';
import { useAppStore, useHabits, useHabitsByHand } from '@/store/hooks';

import { Button, IconKey, Screen } from '../components';
import { Emblem } from '../icons/Emblem';
import { tick, useReducedMotion } from '../motion';
import { Path, Svg } from '../pet/svg';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';
import { PartTitle } from './PartTitle';

const GAP = 8;

function Arrow({ up, color }: { up: boolean; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d={up ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'}
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** One line of the list, sliding to its place. The one under the finger follows the finger instead. */
function Line({ y, height, held, children }: { y: number; height: number; held: Animated.Value | null; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [place] = useState(() => new Animated.Value(y));
  useEffect(() => {
    if (reduced || held) place.setValue(y);
    else Animated.spring(place, { toValue: y, friction: 9, tension: 90, useNativeDriver: true }).start();
  }, [held, place, reduced, y]);
  return (
    <Animated.View style={[styles.line, { height, zIndex: held ? 1 : 0, transform: [{ translateY: held ?? place }] }]}>
      {children}
    </Animated.View>
  );
}

export function Arrange() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const byHand = useHabitsByHand();
  const { fontScale } = useWindowDimensions();
  const size = Math.round(60 * Math.max(1, Math.min(1.8, fontScale)));
  const step = size + GAP;
  const saved = useMemo(() => slotsOf(habits, byHand), [habits, byHand]);
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; base: Slot[] } | null>(null);
  const [finger] = useState(() => new Animated.Value(0));
  const down = useRef(0);
  // What came in by sync waits until the finger is up.
  const shown = drag ? moveSlot(drag.base, drag.from, drag.to) : saved;

  const save = (slots: Slot[]) => {
    tick();
    arrangeHabits(store, placesOf(slots));
  };
  const grip = (at: number) => ({
    onStartShouldSetResponder: () => true,
    onResponderGrant: (e: GestureResponderEvent) => {
      down.current = e.nativeEvent.pageY;
      finger.setValue(at * step);
      setPicked(null);
      setDrag({ from: at, to: at, base: saved });
      tick();
      // True keeps Android's scrolling from taking the drag over.
      return true;
    },
    onResponderTerminationRequest: () => false,
    onResponderMove: (e: GestureResponderEvent) => {
      if (!drag) return;
      const last = drag.base.length - 1;
      const y = Math.max(step * 0.5, Math.min(last * step, drag.from * step + e.nativeEvent.pageY - down.current));
      finger.setValue(y);
      const to = Math.max(1, Math.round(y / step));
      if (to !== drag.to) setDrag({ ...drag, to });
    },
    onResponderRelease: () => {
      if (drag && drag.to !== drag.from) save(shown);
      setDrag(null);
    },
    onResponderTerminate: () => setDrag(null),
  });

  const row = (habit: Habit, at: number) => {
    const open = picked === habit.id;
    const held = drag?.base[drag.from]?.habit?.id === habit.id;
    return (
      <View
        style={[
          styles.row,
          { backgroundColor: colors.surface, borderColor: held || open ? colors.accent : colors.surface },
          held && styles.lifted,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={habit.name}
          accessibilityHint={t('arrange.pick')}
          aria-expanded={open}
          onPress={() => setPicked(open ? null : habit.id)}
          style={styles.name}
        >
          <View style={styles.blob} importantForAccessibility="no-hide-descendants">
            <Emblem emoji={habit.emoji} size={30} />
          </View>
          <Text numberOfLines={2} style={[type.body, styles.grow, { color: colors.text }]}>
            {habit.name}
          </Text>
        </Pressable>
        {open ? (
          <>
            <IconKey label={t('arrange.up', { name: habit.name })} disabled={at === 1} onPress={() => save(moveSlot(saved, at, at - 1))}>
              {(color) => <Arrow up color={at === 1 ? colors.border : color} />}
            </IconKey>
            <IconKey
              label={t('arrange.down', { name: habit.name })}
              disabled={at === saved.length - 1}
              onPress={() => save(moveSlot(saved, at, at + 1))}
            >
              {(color) => <Arrow up={false} color={at === saved.length - 1 ? colors.border : color} />}
            </IconKey>
          </>
        ) : null}
        {/* The keys above do the same for anyone who can't drag. */}
        <View
          {...grip(at)}
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID={`grip-${habit.id}`}
          style={[styles.grip, { touchAction: 'none', userSelect: 'none', cursor: 'grab' } as object]}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d="M5 8.500h14M5 15.500h14" stroke={colors.textMuted} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      </View>
    );
  };

  // Lines keep one order in the tree, so the one being dragged is never taken out from under the finger.
  const lines = shown
    .map((slot, at) => ({ key: slot.habit?.id ?? `# ${slot.part}`, slot, at }))
    .sort((a, b) => (drag ? (a.key < b.key ? -1 : 1) : a.at - b.at));

  return (
    <Screen back title={t('arrange.title')} info={t('arrange.info')}>
      <View style={{ height: shown.length * step }}>
        {lines.map(({ key, slot, at }) => (
          <Line key={key} y={at * step} height={size} held={drag && drag.base[drag.from]?.habit?.id === key ? finger : null}>
            {slot.habit ? (
              row(slot.habit, drag ? drag.base.findIndex((s) => s.habit?.id === key) : at)
            ) : (
              <View style={styles.part}>
                <PartTitle part={slot.part} />
              </View>
            )}
          </Line>
        ))}
      </View>
      {byHand ? <Button kind="quiet" label={t('arrange.byReminder')} onPress={() => arrangeByReminder(store)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0, top: 0 },
  part: { flex: 1, justifyContent: 'flex-end', paddingBottom: space.xs },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, borderWidth: 2, paddingLeft: space.md },
  lifted: { shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  name: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.md },
  blob: { width: 32, alignItems: 'center' },
  grow: { flex: 1 },
  grip: { width: minTouchTarget + 8, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
