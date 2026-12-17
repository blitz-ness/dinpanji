import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { minuteAt, setHour, tapDial, turnDial } from '@/core/time/dial';

import { Button, Stepper } from '../components';
import { useClock, useDuration, useFormat } from '../format';
import { tick } from '../motion';
import { ProgressRing } from '../ProgressRing';
import { Sheet } from '../Sheet';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const SIZE = 252;
const STROKE = 30;
const MIDDLE = SIZE / 2;
const NUMBERS = 84;
const TWELVE = Array.from({ length: 12 }, (_, i) => i);

/** A clock to turn: touch or drag to any minute. The steppers below do the same for a keyboard or a screen reader. */
export default function DialSheet({
  title,
  value: first,
  min,
  max,
  clock,
  onSet,
  onClose,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  clock: boolean;
  onSet: (minutes: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const time = useClock();
  const length = useDuration();
  const format = clock ? time : length;
  const limits = { min, max };
  const [value, setValue] = useState(() => Math.min(max, Math.max(min, first)));
  // Where the middle of the dial is on the page, from the first touch.
  const middle = useRef({ x: 0, y: 0 });

  const point = ({ nativeEvent: e }: GestureResponderEvent, move: typeof tapDial) => {
    const next = move(value, minuteAt(e.pageX - middle.current.x, e.pageY - middle.current.y), limits);
    if (next === value) return;
    if (next % 5 === 0) tick();
    setValue(next);
  };
  const hours = Math.floor(value / 60);
  const minute = value === 60 && max === 60 ? 60 : value % 60;

  return (
    <Sheet onClose={onClose} footer={<Button kind="primary" label={t('dial.set', { time: format(value) })} onPress={() => onSet(value)} />}>
      <Text accessibilityRole="header" style={[type.title, styles.title, { color: colors.text }]}>
        {title}
      </Text>
      <View
        testID="dial"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        aria-hidden
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Keeps the sheet from scrolling under a finger that turns the clock.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const { pageX, pageY, locationX, locationY } = e.nativeEvent;
          middle.current = { x: pageX - locationX + MIDDLE, y: pageY - locationY + MIDDLE };
          point(e, tapDial);
        }}
        onResponderMove={(e) => point(e, turnDial)}
        style={[styles.dial, { touchAction: 'none', userSelect: 'none' } as object]}
      >
        <View pointerEvents="none">
          <ProgressRing size={SIZE} stroke={STROKE} value={minute / 60}>
            {minute === 0 ? <View style={[styles.start, { backgroundColor: colors.accent }]} /> : null}
            {TWELVE.map((i) => {
              const a = (i / 6) * Math.PI;
              const n = i * 5;
              return (
                <Text
                  key={i}
                  allowFontScaling={false}
                  style={[
                    type.label,
                    styles.number,
                    {
                      left: MIDDLE + NUMBERS * Math.sin(a) - 16,
                      top: MIDDLE - NUMBERS * Math.cos(a) - 10,
                      color: n === minute % 60 ? colors.accent : colors.textMuted,
                    },
                  ]}
                >
                  {f.number(n === 0 && max === 60 ? 60 : n)}
                </Text>
              );
            })}
            <Text allowFontScaling={false} numberOfLines={2} style={[type.heading, styles.value, { color: colors.text }]}>
              {format(value).replaceAll('\u00a0', ' ')}
            </Text>
          </ProgressRing>
        </View>
      </View>
      {max > 60 ? (
        <Stepper
          label={t('dial.hour')}
          value={hours}
          min={Math.floor(min / 60)}
          max={Math.floor(max / 60)}
          format={f.number}
          onChange={(h) => setValue(setHour(value, h, limits))}
        />
      ) : null}
      <Stepper label={t('dial.minute')} value={value} min={min} max={max} format={() => f.number(minute)} onChange={setValue} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center' },
  dial: { width: SIZE, height: SIZE, alignSelf: 'center', marginBottom: space.sm },
  number: { position: 'absolute', width: 32, lineHeight: 20, textAlign: 'center' },
  start: { position: 'absolute', top: 0, width: STROKE, height: STROKE, borderRadius: STROKE / 2 },
  value: { maxWidth: 112, textAlign: 'center' },
});
