import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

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

/** A short, satisfying buzz when a habit is completed. */
export function celebrate(): void {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** A lighter tap for steps that don't complete the habit. */
export function tick(): void {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => undefined);
}

/**
 * A key that sinks under the thumb: the face moves down onto its edge while pressed and
 * springs back on release. With reduced motion the face stays still.
 */
export function usePressKey(depth = 3) {
  const reduced = useReducedMotion();
  const [y] = useState(() => new Animated.Value(0));
  return {
    reduced,
    face: { transform: [{ translateY: y }] },
    onPressIn: () => {
      if (!reduced) Animated.timing(y, { toValue: depth, duration: 80, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    },
    onPressOut: () => {
      if (!reduced) Animated.spring(y, { toValue: 0, friction: 5, tension: 220, useNativeDriver: true }).start();
    },
  };
}
