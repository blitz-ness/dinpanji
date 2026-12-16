import * as Haptics from 'expo-haptics';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Cheer } from '@/core/cheer/cheer';
import { AccessibilityInfo, Animated, Platform } from 'react-native';

/** True when the person has asked the system to reduce motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (alive) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

let show: ((cheer: Cheer) => void) | null = null;

const watchers = new Set<() => void>();
let cheering = false;

/** CheerHost says when a celebration covers the screen. */
export function setCheering(on: boolean): void {
  cheering = on;
  watchers.forEach((tell) => tell());
}

/** True while a celebration covers the screen, so the planet can wait and grow in full view. */
export function useCheering(): boolean {
  return useSyncExternalStore(
    (tell) => {
      watchers.add(tell);
      return () => watchers.delete(tell);
    },
    () => cheering,
    () => false,
  );
}

/** Who draws the celebrations: CheerHost, once, at the root. */
export function onCheer(listener: typeof show): void {
  show = listener;
}

/** Something is finished: a buzz, and a full-screen celebration of `cheer`. Set-up steps only buzz. */
export function celebrate(cheer?: Cheer): void {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  if (cheer) show?.(cheer);
}

/** A lighter tap for steps that don't complete the habit. */
export function tick(): void {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => undefined);
}

/** Something that shrinks a little under the thumb and springs back. With reduced motion it only dims. */
export function usePress() {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue: number) => {
    if (!reduced) Animated.spring(scale, { toValue, friction: 7, tension: 260, useNativeDriver: true }).start();
  };
  return { reduced, face: { transform: [{ scale }] }, onPressIn: () => to(0.96), onPressOut: () => to(1) };
}
