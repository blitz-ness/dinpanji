import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from './theme';
import { minTouchTarget, radius, space, type } from './tokens';

/** A scrolling screen with an optional back button and title. */
export function Screen({
  title,
  back = false,
  right,
  children,
}: {
  title?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {(title || back || right) && (
        <View style={styles.header}>
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={8}
              style={styles.iconButton}
            >
              <Text style={[type.heading, { color: colors.text }]}>‹</Text>
            </Pressable>
          )}
          {title ? (
            <Text accessibilityRole="header" numberOfLines={1} style={[type.heading, styles.title, { color: colors.text }]}>
              {title}
            </Text>
          ) : (
            <View style={styles.title} />
          )}
          {right}
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

export function Button({
  label,
  onPress,
  kind = 'secondary',
  disabled = false,
  accessibilityHint,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const background = kind === 'primary' ? colors.accent : kind === 'secondary' ? colors.surface : 'transparent';
  const text = kind === 'primary' ? colors.accentText : kind === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: kind === 'secondary' ? colors.border : 'transparent',
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Text style={[type.body, styles.buttonText, { color: text }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, muted = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; muted?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: muted ? colors.surfaceMuted : colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="header" style={[type.caption, styles.sectionTitle, { color: colors.textMuted }]}>
      {children}
    </Text>
  );
}

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        style={[
          type.body,
          styles.input,
          { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        ]}
        {...input}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** A tappable row that opens another page: a title, an optional line under it, and a chevron. */
export function MenuRow({ title, detail, onPress }: { title: string; detail?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, { backgroundColor: pressed ? colors.surfaceMuted : 'transparent' }]}
    >
      <View style={styles.menuText}>
        <Text style={[type.body, styles.menuTitle, { color: colors.text }]}>{title}</Text>
        {detail ? (
          <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Text style={[type.heading, { color: colors.textMuted }]} importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  );
}

/** An on/off switch with its label and an optional hint: one tap, no second choice to read. */
export function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (on: boolean) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.toggleRow}
    >
      <View style={styles.menuText}>
        <Text style={[type.body, styles.menuTitle, { color: colors.text }]}>{label}</Text>
        {hint ? <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
      </View>
      <View
        style={[
          styles.track2,
          { backgroundColor: value ? colors.accent : colors.surfaceMuted, borderColor: value ? colors.accent : colors.border },
        ]}
      >
        <View
          style={[
            styles.knob,
            { backgroundColor: value ? colors.accentText : colors.surface, alignSelf: value ? 'flex-end' : 'flex-start' },
          ]}
        />
      </View>
    </Pressable>
  );
}

/** A row of choices where exactly one is picked. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return <Chips label={label} options={options} selected={[value]} onToggle={onChange} radio />;
}

/** A wrapping row of chips; several can be on unless `radio`. */
export function Chips<T extends string | number>({
  label,
  options,
  selected,
  onToggle,
  radio = false,
}: {
  label?: string;
  options: { value: T; label: string; accessibilityLabel?: string }[];
  selected: T[];
  onToggle: (value: T) => void;
  radio?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      {label ? <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text> : null}
      <View accessibilityRole={radio ? 'radiogroup' : undefined} style={styles.chips}>
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole={radio ? 'radio' : 'checkbox'}
              accessibilityState={radio ? { selected: on } : { checked: on }}
              accessibilityLabel={o.accessibilityLabel ?? o.label}
              onPress={() => onToggle(o.value)}
              style={[
                styles.chip,
                { backgroundColor: on ? colors.accent : colors.surface, borderColor: on ? colors.accent : colors.border },
              ]}
            >
              <Text style={[type.body, { color: on ? colors.accentText : colors.text }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = String,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (n: number) => string;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <View style={styles.field}>
      <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
        style={styles.stepper}
      >
        <Pressable
          accessibilityLabel={t('common.decrease')}
          disabled={value <= min}
          onPress={() => set(value - step)}
          style={[styles.stepButton, { borderColor: colors.border, opacity: value <= min ? 0.4 : 1 }]}
        >
          <Text style={[type.heading, { color: colors.text }]}>−</Text>
        </Pressable>
        <Text style={[type.heading, styles.stepValue, { color: colors.text }]}>{format(value)}</Text>
        <Pressable
          accessibilityLabel={t('common.increase')}
          disabled={value >= max}
          onPress={() => set(value + step)}
          style={[styles.stepButton, { borderColor: colors.border, opacity: value >= max ? 0.4 : 1 }]}
        >
          <Text style={[type.heading, { color: colors.text }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const colors = useColors();
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
    >
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    minHeight: minTouchTarget + space.sm,
  },
  title: { flex: 1 },
  iconButton: { minWidth: minTouchTarget, minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  button: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontWeight: '600' },
  card: { padding: space.lg, borderRadius: radius.md, borderWidth: 1, gap: space.sm },
  sectionTitle: { textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '600' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: minTouchTarget + space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
  },
  menuText: { flex: 1, gap: 2 },
  menuTitle: { fontWeight: '600' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouchTarget, paddingVertical: space.xs },
  track2: { width: 52, height: 32, borderRadius: radius.full, borderWidth: 1, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: radius.full },
  field: { gap: space.xs },
  input: { minHeight: minTouchTarget, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 64, textAlign: 'center' },
  track: { height: 8, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
