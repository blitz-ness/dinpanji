import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PIN_LENGTH } from '@/core/lock/lock';

import { useFormat } from '../format';
import { tick } from '../motion';
import { Path, Svg } from '../pet/svg';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';

/** Six dots and ten keys. Calls `onFull` with the sixth digit and empties itself for the next try. */
export function PinPad({
  title,
  note,
  error = false,
  disabled = false,
  corner,
  onFull,
}: {
  title: string;
  /** A line under the dots: what went wrong, or how long to wait. */
  note?: string;
  error?: boolean;
  disabled?: boolean;
  /** What goes in the empty place left of the zero. */
  corner?: ReactNode;
  onFull: (pin: string) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const [pin, setPin] = useState('');

  function press(digit: number) {
    if (disabled) return;
    tick();
    const next = pin + String(digit);
    if (next.length < PIN_LENGTH) setPin(next);
    else {
      setPin('');
      onFull(next);
    }
  }

  const key = (digit: number) => (
    <Pressable
      key={digit}
      accessibilityRole="button"
      accessibilityLabel={f.number(digit)}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => press(digit)}
      style={({ pressed }) => [
        styles.key,
        { backgroundColor: pressed ? colors.accentSoft : colors.surfaceMuted, opacity: disabled ? 0.45 : 1 },
      ]}
    >
      <Text maxFontSizeMultiplier={1.4} style={[type.title, { color: colors.text }]}>
        {f.number(digit)}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.pad}>
      <Text accessibilityRole="header" style={[type.heading, styles.center, { color: colors.text }]}>
        {title}
      </Text>
      <View
        accessible
        accessibilityLabel={t('lock.entered', { n: f.number(pin.length), total: f.number(PIN_LENGTH) })}
        accessibilityLiveRegion="polite"
        style={styles.dots}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              { borderColor: error ? colors.danger : colors.accent },
              i < pin.length && { backgroundColor: colors.accent },
            ]}
          />
        ))}
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={[type.caption, styles.center, styles.note, { color: error ? colors.danger : colors.textMuted }]}
      >
        {note ?? ''}
      </Text>
      {[1, 4, 7].map((first) => (
        <View key={first} style={styles.row}>
          {[first, first + 1, first + 2].map(key)}
        </View>
      ))}
      <View style={styles.row}>
        <View style={styles.corner}>{corner}</View>
        {key(0)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('lock.delete')}
          aria-disabled={!pin}
          disabled={!pin}
          onPress={() => setPin(pin.slice(0, -1))}
          style={({ pressed }) => [styles.corner, { opacity: !pin ? 0.3 : pressed ? 0.6 : 1 }]}
        >
          <Svg width={28} height={28} viewBox="0 0 24 24">
            <Path
              d="M8.5 5H20a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H8.5L2.5 12zM11.5 9.5l5 5M16.5 9.5l-5 5"
              stroke={colors.text}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Pressable>
      </View>
    </View>
  );
}

const KEY = 68;
const styles = StyleSheet.create({
  pad: { alignItems: 'center', gap: space.md },
  center: { textAlign: 'center' },
  dots: { flexDirection: 'row', gap: space.md, paddingVertical: space.xs },
  dot: { width: 16, height: 16, borderRadius: radius.full, borderWidth: 2 },
  note: { minHeight: 20 },
  row: { flexDirection: 'row', gap: space.xl },
  key: { width: KEY, height: KEY, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  corner: { width: KEY, height: KEY, alignItems: 'center', justifyContent: 'center' },
});
