import { router, useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  Platform,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePressKey, useReducedMotion } from './motion';
import { Path, Svg } from './pet/svg';
import { useColors, useElevation } from './theme';
import { maxContentWidth, minTouchTarget, radius, space, type } from './tokens';
import { Emblem } from '@/ui/icons/Emblem';

/** A small drawn chevron, pointing right unless `back`. */
export function Chevron({ color, back = false, size = 20 }: { color: string; back?: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * A scrolling screen with an optional back button and title. `large` marks the tab pages:
 * a big title, and room at the bottom for the floating tab bar.
 */
export function Screen({
  title,
  back = false,
  large = false,
  right,
  children,
}: {
  title?: string;
  back?: boolean;
  large?: boolean;
  right?: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  // On the web the open page names the browser tab, also after going back to it.
  const focused = useIsFocused();
  useEffect(() => {
    if (Platform.OS === 'web' && focused) document.title = title ? `${title} - Sirel` : 'Sirel';
  }, [focused, title]);
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {(title || back || right) && (
        <View style={styles.header}>
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={4}
              style={[styles.iconButton, { backgroundColor: colors.surfaceMuted }]}
            >
              <Chevron color={colors.text} back />
            </Pressable>
          )}
          {title ? (
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[large ? type.title : type.heading, styles.title, { color: colors.text }]}
            >
              {title}
            </Text>
          ) : (
            <View style={styles.title} />
          )}
          {right}
        </View>
      )}
      <ScrollView
        contentContainerStyle={[styles.content, large && { paddingBottom: 100 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

/**
 * Primary and secondary buttons are keys: a face on a darker edge that sinks when pressed. One
 * primary button a page at most; the soft lilac secondary says "also possible".
 * Quiet and danger buttons are plain text.
 */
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
  const key = usePressKey();
  const primary = kind === 'primary';
  const keyed = primary || kind === 'secondary';
  const text = primary ? colors.accentText : kind === 'danger' ? colors.danger : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={disabled}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      onPressIn={keyed ? key.onPressIn : undefined}
      onPressOut={keyed ? key.onPressOut : undefined}
      style={({ pressed }) => [
        styles.key,
        keyed && { paddingBottom: 4, backgroundColor: primary ? colors.accentEdge : colors.accentSoftEdge },
        { opacity: disabled ? 0.5 : pressed && (!keyed || key.reduced) ? 0.85 : 1 },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.face,
          keyed && {
            minHeight: primary ? 50 : 46,
            backgroundColor: primary ? colors.accent : colors.accentSoft,
          },
          keyed && key.face,
        ]}
      >
        <Text style={[type.bodyStrong, styles.buttonText, { color: text }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** A rounded card that sits on the page. `muted` is flat; `tone` tints it green or warm. */
export function Card({
  children,
  style,
  muted = false,
  tone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  muted?: boolean;
  tone?: 'soft' | 'warm';
}) {
  const colors = useColors();
  const raised = useElevation();
  const background = tone === 'soft' ? colors.accentSoft : tone === 'warm' ? colors.warmSoft : muted ? colors.surfaceMuted : colors.surface;
  return <View style={[styles.card, !muted && !tone && raised, { backgroundColor: background }, style]}>{children}</View>;
}

/** A small heading over a group, with an optional icon before it. */
export function SectionTitle({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.sectionRow}>
      {icon}
      <Text accessibilityRole="header" style={[type.section, { color: colors.text }]}>
        {children}
      </Text>
    </View>
  );
}

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: string }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[type.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        style={[
          type.body,
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : focused ? colors.accent : colors.control,
            borderWidth: focused ? 2 : 1.5,
          },
        ]}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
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

/** A round key for a page's corner: one drawn icon and a spoken name, no word on screen. */
export function IconKey({
  label,
  onPress,
  primary = false,
  children,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  /** Draws the icon in the colour the key gives it. */
  children: (color: string) => ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        primary ? { backgroundColor: colors.accent } : { backgroundColor: colors.accentSoft },
        { opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {children(primary ? colors.accentText : colors.accent)}
    </Pressable>
  );
}

/** A tappable row that opens another page: an optional drawn icon or emoji, a title, an optional line under it, and a chevron. */
export function MenuRow({ title, detail, icon, onPress }: { title: string; detail?: string; icon?: ReactNode; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, { backgroundColor: pressed ? colors.surfaceMuted : 'transparent' }]}
    >
      {icon ? (
        <View style={[styles.blob, { backgroundColor: colors.surfaceMuted }]} importantForAccessibility="no-hide-descendants">
          {typeof icon === 'string' ? <Emblem emoji={icon} size={28} /> : icon}
        </View>
      ) : null}
      <View style={styles.menuText}>
        <Text style={[type.bodyStrong, { color: colors.text }]}>{title}</Text>
        {detail ? (
          <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Chevron color={colors.textMuted} />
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
  const reduced = useReducedMotion();
  const [x] = useState(() => new Animated.Value(value ? 20 : 0));
  useEffect(() => {
    if (reduced) x.setValue(value ? 20 : 0);
    else Animated.timing(x, { toValue: value ? 20 : 0, duration: 140, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [value, reduced, x]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-checked={value}
      onPress={() => onChange(!value)}
      style={styles.toggleRow}
    >
      <View style={styles.menuText}>
        <Text style={[type.bodyStrong, { color: colors.text }]}>{label}</Text>
        {hint ? <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
      </View>
      <View
        style={[
          styles.track2,
          { backgroundColor: value ? colors.accent : colors.surfaceMuted, borderColor: value ? colors.accent : colors.control },
        ]}
      >
        <Animated.View
          style={[styles.knob, { backgroundColor: value ? colors.accentText : colors.surface, transform: [{ translateX: x }] }]}
        />
      </View>
    </Pressable>
  );
}

/** The longest label that fits a third of a narrow phone. */
const SEGMENT_LETTERS = 11;

/** A row of choices where exactly one is picked. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  scroll,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  scroll?: boolean;
}) {
  const colors = useColors();
  // Two or three short options read best side by side in one track; longer ones wrap as chips.
  if (options.length > 3 || scroll || options.some((o) => o.label.length > SEGMENT_LETTERS)) {
    return <Chips label={label} options={options} selected={[value]} onToggle={onChange} radio scroll={scroll} />;
  }
  return (
    <View style={styles.field}>
      {label ? <Text style={[type.label, { color: colors.text }]}>{label}</Text> : null}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segments, { backgroundColor: colors.border }]}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[styles.segment, on ? { backgroundColor: colors.accent } : null]}
            >
              <Text style={[type.label, styles.buttonText, { color: on ? colors.accentText : colors.text }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A wrapping row of chips, or one sideways-scrolling row with `scroll`; several can be on unless `radio`. */
export function Chips<T extends string | number>({
  label,
  options,
  selected,
  onToggle,
  radio = false,
  scroll = false,
}: {
  label?: string;
  /** `emoji` draws an icon before the label; with an empty label it stands alone. */
  options: { value: T; label: string; emoji?: string; accessibilityLabel?: string }[];
  selected: T[];
  onToggle: (value: T) => void;
  radio?: boolean;
  scroll?: boolean;
}) {
  const colors = useColors();
  const chips = options.map((o) => {
    const on = selected.includes(o.value);
    return (
      <Pressable
        key={String(o.value)}
        accessibilityRole={radio ? 'radio' : 'checkbox'}
        aria-checked={on}
        accessibilityLabel={o.accessibilityLabel ?? o.label}
        onPress={() => onToggle(o.value)}
        style={[
          styles.chip,
          o.label.length < 2 ? styles.roundChip : null,
          {
            backgroundColor: on ? colors.accentSoft : colors.surface,
            borderColor: on ? colors.accent : colors.border,
          },
        ]}
      >
        {o.emoji ? <Emblem emoji={o.emoji} size={o.label ? 24 : 32} /> : null}
        {o.label ? <Text style={[on ? type.bodyStrong : type.body, { color: on ? colors.accent : colors.text }]}>{o.label}</Text> : null}
      </Pressable>
    );
  });
  return (
    <View style={styles.field}>
      {label ? <Text style={[type.label, { color: colors.text }]}>{label}</Text> : null}
      {scroll ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityRole={radio ? 'radiogroup' : undefined}
          contentContainerStyle={styles.chipRow}
        >
          {chips}
        </ScrollView>
      ) : (
        <View accessibilityRole={radio ? 'radiogroup' : undefined} style={styles.chips}>
          {chips}
        </View>
      )}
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
      <Text style={[type.label, { color: colors.text }]}>{label}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
        style={[styles.stepper, { backgroundColor: colors.surfaceMuted }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.decrease')}
          disabled={value <= min}
          onPress={() => set(value - step)}
          style={[styles.stepButton, { backgroundColor: colors.surface, opacity: value <= min ? 0.4 : 1 }]}
        >
          <Text style={[type.heading, { color: colors.text }]}>−</Text>
        </Pressable>
        <Text style={[type.heading, styles.stepValue, { color: colors.text }]}>{format(value)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.increase')}
          disabled={value >= max}
          onPress={() => set(value + step)}
          style={[styles.stepButton, { backgroundColor: colors.surface, opacity: value >= max ? 0.4 : 1 }]}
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
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
    >
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    minHeight: minTouchTarget + space.sm,
  },
  title: { flex: 1 },
  iconButton: { width: minTouchTarget, height: minTouchTarget, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    padding: space.lg,
    gap: space.lg,
    paddingBottom: space.xxl * 2,
  },
  key: { borderRadius: radius.md },
  face: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { textAlign: 'center' },
  card: { padding: space.lg, borderRadius: radius.xl, gap: space.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, marginTop: space.xs },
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
  blob: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouchTarget, paddingVertical: space.xs },
  track2: { width: 52, height: 32, borderRadius: radius.full, borderWidth: 1.5, padding: 2.5, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: radius.full },
  field: { gap: space.sm, paddingTop: space.xs },
  input: { minHeight: minTouchTarget + 4, borderRadius: radius.md, paddingHorizontal: space.md },
  segments: { flexDirection: 'row', padding: space.xs, borderRadius: radius.md },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radius.sm + 2,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chipRow: { gap: space.sm, paddingRight: space.lg },
  chip: {
    borderWidth: 2,
    flexDirection: 'row',
    gap: space.sm,
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** One sign only: five of these fit in a row on a 320-point phone. */
  roundChip: { width: minTouchTarget, paddingHorizontal: 0, justifyContent: 'center' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    padding: space.xs,
    borderRadius: radius.full,
  },
  stepButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 64, textAlign: 'center' },
  track: { height: 12, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
