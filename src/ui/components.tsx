import { router, useIsFocused } from 'expo-router';
import { Children, Fragment, isValidElement, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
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
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from './motion';
import { Circle, Path, Svg } from './pet/svg';
import { useColors } from './theme';
import { maxContentWidth, minTouchTarget, radius, skies, space, tints, type, type Tint } from './tokens';
import { placeSky, SCENE_HEIGHT, type Place } from './world/places';
import { Emblem } from '@/ui/icons/Emblem';

const Scene = lazy(() => import('./chunk').then((m) => ({ default: m.Scene })));
const InfoSheet = lazy(() => import('./InfoSheet'));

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
 * A small ⓘ that opens a sheet with the longer explanation. Pages show names, icons and numbers;
 * whatever needs a sentence (privacy, health, how something is worked out) waits in here.
 */
export function Info({ title, text, color }: { title: string; text: string; color?: string }) {
  const colors = useColors();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.about', { name: title })}
        onPress={() => setOpen(true)}
        style={styles.info}
      >
        <Svg width={21} height={21} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={9.2} stroke={color ?? colors.accent} strokeWidth={1.8} fill="none" />
          <Path d="M12 11v5.5M12 7.6v.1" stroke={color ?? colors.accent} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
      {open ? (
        <Suspense fallback={null}>
          <InfoSheet title={title} text={text} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

/**
 * A scrolling page. At its top is a piece of the pet's world: `scene` draws one of the named
 * places, and a tab brings its own with `hero` over the sky colour `sky`. The header keeps that
 * colour, and the page's cards start under the ground line. Without either it is a plain page.
 */
export function Screen({
  title,
  back = false,
  large = false,
  info,
  right,
  scene,
  say,
  hero,
  sky,
  children,
}: {
  title?: string;
  back?: boolean;
  large?: boolean;
  info?: string;
  right?: ReactNode;
  scene?: Place;
  /** The pet's one short line in the scene. */
  say?: string;
  hero?: ReactNode;
  sky?: string;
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
  const top = sky ?? (scene ? skies[placeSky[scene]][0] : undefined);
  const ink = top ? WHITE : colors.text;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: top ?? colors.background }]} edges={['top', 'left', 'right']}>
      {top && focused ? <StatusBar style="light" /> : null}
      {(title || back || right) && (
        <View style={styles.header}>
          {large ? null : (
            <View style={styles.side}>
              {back ? (
                <IconKey
                  onSky={top !== undefined}
                  label={t('common.back')}
                  onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                >
                  {(color) => <Chevron color={color} back size={22} />}
                </IconKey>
              ) : null}
            </View>
          )}
          <Text
            accessibilityRole={title ? 'header' : undefined}
            numberOfLines={1}
            style={[large ? type.display : [type.heading, styles.centred], styles.title, { color: ink }]}
          >
            {title}
          </Text>
          <View style={[styles.side, styles.end]}>
            {title && info ? <Info title={title} text={info} color={top ? WHITE : undefined} /> : null}
            {right}
          </View>
        </View>
      )}
      <ScrollView style={{ backgroundColor: colors.background }} keyboardShouldPersistTaps="handled">
        {hero ??
          (scene ? (
            <View style={[styles.scene, { backgroundColor: top }]}>
              <Suspense fallback={null}>
                <Scene place={scene} say={say} />
              </Suspense>
            </View>
          ) : null)}
        <View style={[styles.content, large && { paddingBottom: 100 + insets.bottom }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const WHITE = '#FFFFFF';
const KEY_DEPTH = 5;

type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

/**
 * The main button is a sun-yellow key that sinks when pressed; a page has one at most. The soft
 * violet one is what is also possible. Quiet and danger buttons are plain text.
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
  const primary = kind === 'primary';
  const filled = primary || kind === 'secondary';
  const text = primary ? colors.onSun : kind === 'danger' ? colors.danger : colors.accent;
  return (
    <Pressable
      // A fresh view for each kind: Android squares the corners of a view that gains its fill later.
      key={kind}
      accessibilityRole="button"
      aria-disabled={disabled}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        primary && { backgroundColor: colors.sunEdge, paddingBottom: KEY_DEPTH },
        { opacity: disabled ? 0.45 : pressed && !primary ? 0.7 : 1 },
        style,
      ]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.face,
            filled && { minHeight: primary ? 54 : 48, backgroundColor: primary ? colors.sun : colors.accentSoft },
            primary && pressed && { transform: [{ translateY: KEY_DEPTH - 1 }] },
          ]}
        >
          <Text style={[primary ? type.heading : type.bodyStrong, styles.buttonText, { color: text }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** A white group on the grey page. `muted` is a plain fill; `tone` tints it indigo or warm. */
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
  const background = tone === 'soft' ? colors.accentSoft : tone === 'warm' ? colors.warmSoft : muted ? colors.surfaceMuted : colors.surface;
  return <View style={[styles.card, { backgroundColor: background }, style]}>{children}</View>;
}

/** Everything directly inside, with fragments opened up, so each row gets its own hairline. */
function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment ? flatten(child.props.children) : [child],
  );
}

/** A grouped list: rows in one white card with hairlines between them, as in iOS Settings. */
export function List({
  children,
  inset = 0,
}: {
  children: ReactNode;
  /** Where the hairlines start, to line up with the text after an icon. */ inset?: number;
}) {
  const colors = useColors();
  return (
    <View style={[styles.list, { backgroundColor: colors.surface }]}>
      {flatten(children).map((child, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.hairline, { backgroundColor: colors.border, marginLeft: inset }]} /> : null}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

/** Where a hairline starts in a list whose rows have icons. */
export const ICON_INSET = 46;

/** A white icon on a small full-colour square, the way iOS marks a place. */
export function IconSquare({ tint, size = 32, children }: { tint: Tint; size?: number; children: ReactNode }) {
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[styles.square, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: tints[tint] }]}
    >
      {children}
    </View>
  );
}

/** A heading over a group, with an optional icon before it and an optional ⓘ after it. */
export function SectionTitle({
  children,
  icon,
  info,
  inCard,
}: {
  children: string;
  icon?: ReactNode;
  info?: string;
  /** Lines up with the card's own content. */ inCard?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.sectionRow, inCard && styles.sectionInCard]}>
      {icon}
      <Text accessibilityRole="header" style={[type.section, styles.shrink, { color: colors.text }]}>
        {children}
      </Text>
      {info ? <Info title={children} text={info} /> : null}
    </View>
  );
}

/** The name above a field or a set of options, with its ⓘ. */
function Label({ text, info }: { text?: string; info?: string }) {
  const colors = useColors();
  if (!text) return null;
  return (
    <View style={styles.labelRow}>
      <Text style={[type.label, styles.shrink, { color: colors.text }]}>{text}</Text>
      {info ? <Info title={text} text={info} /> : null}
    </View>
  );
}

/** A text field, `tall` for a page of writing. `hint` waits behind an ⓘ beside the label; screen readers hear it with the field. */
export function Field({
  label,
  hint,
  error,
  tall = false,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string; tall?: boolean }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Label text={label} info={hint} />
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[
          type.body,
          styles.input,
          tall && styles.tall,
          {
            color: colors.text,
            backgroundColor: colors.surfaceMuted,
            borderColor: error ? colors.danger : focused ? colors.accent : colors.surfaceMuted,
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
      ) : null}
    </View>
  );
}

/** A round key for a page's corner: one drawn icon and a spoken name, no word on screen. */
export function IconKey({
  label,
  onPress,
  primary = false,
  disabled = false,
  onSky = false,
  children,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  /** Over a scene: a see-through key with a white icon. */
  onSky?: boolean;
  /** Draws the icon in the colour the key gives it. */
  children: (color: string) => ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: primary ? colors.sun : onSky ? 'rgba(255,255,255,0.22)' : colors.surface },
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      {children(primary ? colors.onSun : onSky ? WHITE : colors.text)}
    </Pressable>
  );
}

/** A row that opens another page: an optional icon, a title, an optional value or line under it, and a chevron. */
export function MenuRow({ title, detail, icon, onPress }: { title: string; detail?: string; icon?: ReactNode; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.5 : 1 }]}
    >
      {icon ? (
        <View style={styles.blob} importantForAccessibility="no-hide-descendants">
          {typeof icon === 'string' ? <Emblem emoji={icon} size={32} /> : icon}
        </View>
      ) : null}
      <View style={styles.menuText}>
        <Text style={[type.body, { color: colors.text }]}>{title}</Text>
        {detail ? (
          <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Chevron color={colors.control} size={17} />
    </Pressable>
  );
}

/** An on/off switch with its label; `hint` waits behind an ⓘ. */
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
    <View style={styles.toggleRow}>
      {/* The word works the switch too, but only the switch itself is announced. */}
      <Pressable accessible={false} tabIndex={-1} importantForAccessibility="no" onPress={() => onChange(!value)} style={styles.shrink}>
        <Text style={[type.body, { color: colors.text }]}>{label}</Text>
      </Pressable>
      {hint ? <Info title={label} text={hint} /> : null}
      <View style={styles.spacer} />
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        aria-checked={value}
        onPress={() => onChange(!value)}
        style={styles.switchTarget}
      >
        <View style={[styles.track2, { backgroundColor: value ? colors.done : colors.control }]}>
          <Animated.View style={[styles.knob, { transform: [{ translateX: x }] }]} />
        </View>
      </Pressable>
    </View>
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
  info,
  name,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  scroll?: boolean;
  /** A longer explanation, behind an ⓘ beside the label. */
  info?: string;
  /** What a screen reader calls the group when the screen already shows its name. */
  name?: string;
}) {
  const colors = useColors();
  // Two or three short options read best side by side in one track; longer ones wrap as chips.
  if (options.length > 3 || scroll || options.some((o) => o.label.length > SEGMENT_LETTERS)) {
    return <Chips label={label} options={options} selected={[value]} onToggle={onChange} radio scroll={scroll} info={info} />;
  }
  return (
    <View style={styles.field}>
      <Label text={label} info={info} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={name ?? label}
        style={[styles.segments, { backgroundColor: colors.surfaceMuted }]}
      >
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
  info,
}: {
  label?: string;
  /** `emoji` draws an icon before the label; with an empty label it stands alone. */
  options: { value: T; label: string; emoji?: string; accessibilityLabel?: string }[];
  selected: T[];
  onToggle: (value: T) => void;
  radio?: boolean;
  scroll?: boolean;
  info?: string;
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
          scroll ? null : styles.wrapChip,
          {
            backgroundColor: on ? (o.label ? colors.accent : colors.accentSoft) : colors.surfaceMuted,
            borderColor: on ? colors.accent : colors.surfaceMuted,
          },
        ]}
      >
        {o.emoji ? <Emblem emoji={o.emoji} size={o.label ? 24 : 32} /> : null}
        {o.label ? <Text style={[type.label, styles.chipText, { color: on ? colors.accentText : colors.text }]}>{o.label}</Text> : null}
      </Pressable>
    );
  });
  return (
    <View style={styles.field}>
      <Label text={label} info={info} />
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
    <View style={styles.stepperRow}>
      <Text style={[type.body, styles.shrink, { color: colors.text }]}>{label}</Text>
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
          style={[styles.stepButton, { opacity: value <= min ? 0.4 : 1 }]}
        >
          <Text style={[type.heading, { color: colors.accent }]}>−</Text>
        </Pressable>
        <Text style={[type.bodyStrong, styles.stepValue, { color: colors.text }]}>{format(value)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.increase')}
          disabled={value >= max}
          onPress={() => set(value + step)}
          style={[styles.stepButton, { opacity: value >= max ? 0.4 : 1 }]}
        >
          <Text style={[type.heading, { color: colors.accent }]}>+</Text>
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
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: colors.done }]} />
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
    minHeight: minTouchTarget + space.md,
  },
  title: { flex: 1 },
  centred: { textAlign: 'center' },
  /** Both sides at least a key wide, so the title stays in the middle. */
  side: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: minTouchTarget },
  end: { justifyContent: 'flex-end' },
  info: { width: minTouchTarget, height: minTouchTarget, marginVertical: -space.sm, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: minTouchTarget, height: minTouchTarget, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    padding: space.lg,
    gap: space.lg,
    paddingBottom: space.xxl * 2,
  },
  key: { borderRadius: radius.full },
  scene: { height: SCENE_HEIGHT },
  face: {
    minHeight: minTouchTarget,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { textAlign: 'center' },
  card: { padding: space.lg, borderRadius: radius.xl, gap: space.md },
  list: { paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.xl },
  hairline: { height: StyleSheet.hairlineWidth },
  square: { alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  spacer: { flex: 1, minWidth: space.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm, paddingHorizontal: space.xs },
  sectionInCard: { marginTop: 0, paddingHorizontal: 0 },
  labelRow: { flexDirection: 'row', alignItems: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md + 2, minHeight: 52, paddingVertical: space.sm },
  menuText: { flex: 1 },
  blob: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  switchTarget: { minHeight: minTouchTarget, justifyContent: 'center' },
  track2: { width: 52, height: 32, borderRadius: radius.full, padding: 2.5, justifyContent: 'center' },
  knob: { width: 27, height: 27, borderRadius: radius.full, backgroundColor: '#FFFFFF', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' },
  field: { gap: space.sm },
  input: { minHeight: 50, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: space.md },
  tall: { minHeight: 280, paddingVertical: space.md, textAlignVertical: 'top' },
  segments: { flexDirection: 'row', padding: 3, borderRadius: radius.full },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radius.full,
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
    paddingHorizontal: space.lg - 2,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapChip: { maxWidth: '100%' },
  chipText: { flexShrink: 1 },
  /** One sign only: five of these fit in a row on a 320-point phone. */
  roundChip: { width: minTouchTarget, paddingHorizontal: 0, justifyContent: 'center' },
  stepperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    minHeight: 52,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.full },
  stepButton: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 48, textAlign: 'center', fontVariant: ['tabular-nums'] },
  track: { height: 10, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
