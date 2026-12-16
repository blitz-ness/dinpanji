/**
 * The Today home-screen widget (Android). The function below runs in the
 * widget's own small JavaScript runtime, not in the app: it can use only Expo
 * UI components, modifiers and its props, so nothing from outside it is
 * referenced (see the `'widget'` directive in the expo-widgets docs).
 */
import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  clickable,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { WidgetProps } from '@/core/widget/today';

const TodayWidget = (props: WidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const colors = dark
    ? { bg: '#1E1B17', row: '#2A2620', text: '#F3EEE7', muted: '#A99F93', accent: '#5BC08F' }
    : { bg: '#FFFFFF', row: '#F2EDE4', text: '#1F1B16', muted: '#6B6258', accent: '#2F7D5B' };

  const num = (n: number) => {
    const s = String(n);
    if (!props.digits || props.digits.length !== 10) return s;
    let out = '';
    for (const c of s) out += c >= '0' && c <= '9' ? props.digits.charAt(Number(c)) : c;
    return out;
  };
  const now = new Date();
  const pad = (n: number) => (n < 10 ? '0' : '') + n;
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const items = props.items ?? [];
  const taps = props.taps ?? [];
  const stale = props.day !== today;
  const allDone = items.length > 0 && items.every((item) => item.done);

  // A tap marks the habit here and keeps the tap for the app; the newest 200 are kept.
  const tap = (id: string) => {
    const next = items.map((item) => {
      if (item.id !== id) return item;
      if (item.kind === 'count') {
        const amount = item.amount + 1;
        return { ...item, amount, done: amount >= item.target };
      }
      return { ...item, amount: Math.max(item.amount, item.target), done: true };
    });
    const kept = taps.length >= 200 ? taps.slice(taps.length - 199) : taps;
    return { items: next, taps: [...kept, { id, day: props.day, at: Date.now() }] };
  };

  const status = (item: WidgetProps['items'][number]) => {
    if (item.kind === 'count' || (item.kind === 'minutes' && !item.done)) {
      return `${num(Math.min(item.amount, 9999))}/${num(item.target)}`;
    }
    return item.done ? '✓' : '○';
  };

  return (
    <Column modifiers={[fillMaxSize(), background(colors.bg), cornerRadius(20), padding(14, 12, 14, 12)]}>
      <Row modifiers={[fillMaxWidth(), openURL('dinpanji:///')]} verticalAlignment="center">
        <Text color={colors.text} style={{ fontSize: 16, fontWeight: 'bold' }} maxLines={1}>
          {props.title}
        </Text>
        <Spacer modifiers={[width(8)]} />
        <Text color={colors.muted} style={{ fontSize: 13 }}>
          {stale ? '' : `${num(items.filter((item) => item.done).length)}/${num(items.length)}`}
        </Text>
      </Row>
      <Spacer modifiers={[height(8)]} />
      {stale ? (
        <Text color={colors.muted} style={{ fontSize: 14 }} modifiers={[openURL('dinpanji:///')]}>
          {props.stale}
        </Text>
      ) : items.length === 0 ? (
        <Text color={colors.muted} style={{ fontSize: 14 }} modifiers={[openURL('dinpanji:///')]}>
          {props.empty}
        </Text>
      ) : (
        <Column modifiers={[fillMaxWidth()]}>
          {items.map((item) => (
            <Column key={item.id} modifiers={[fillMaxWidth(), padding(0, 0, 0, 6)]}>
              <Row
                verticalAlignment="center"
                modifiers={[
                  fillMaxWidth(),
                  background(colors.row),
                  cornerRadius(12),
                  padding(10, 8, 12, 8),
                  item.done && item.kind !== 'count' ? openURL('dinpanji:///') : clickable(() => tap(item.id)),
                ]}
              >
                <Text color={item.done ? colors.accent : colors.muted} style={{ fontSize: 14, fontWeight: 'bold' }} modifiers={[width(52)]}>
                  {status(item)}
                </Text>
                <Text color={item.done ? colors.muted : colors.text} style={{ fontSize: 14 }} maxLines={1} overflow="ellipsis">
                  {item.label}
                </Text>
              </Row>
            </Column>
          ))}
          {allDone || props.more ? (
            <Text color={allDone ? colors.accent : colors.muted} style={{ fontSize: 13 }} modifiers={[padding(4, 6, 4, 0)]}>
              {allDone ? props.allDone : props.more}
            </Text>
          ) : null}
        </Column>
      )}
    </Column>
  );
};

// The name must match app.json and WIDGET_NAME in src/core/widget/today.ts. It is
// written out here so this file stays self-contained for the widget's own build.
export default createWidget<WidgetProps>('DinpanjiToday', TodayWidget, {
  day: '',
  title: 'Sirel',
  allDone: '',
  empty: '',
  stale: 'Open Sirel to set up this widget.',
  more: '',
  digits: '',
  items: [],
  taps: [],
});
