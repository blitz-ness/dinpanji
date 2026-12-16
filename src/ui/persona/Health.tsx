/**
 * Your health: how the last week compares with common guidelines, from what
 * you already log, with one small change and a starter pack for each gap.
 * Height, weight and year of birth are optional. A guide, not medical
 * advice; no calories and no weight goals.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { needForAge } from '@/core/daylog/sleepDebt';
import { packById } from '@/core/habits/packs';
import { DEFAULT_PERSONA } from '@/core/persona/persona';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { bmi, checkup, HEIGHT_LIMITS, WEIGHT_LIMITS, type Check } from '@/core/wellbeing/checkup';
import { AreaStrings } from '@/i18n/AreaStrings';
import { setBirthYear, setBodyOn, setDayLogOn } from '@/store/actions';
import { setBodySize, useBodySize } from '@/store/bodySize';
import {
  useAppStore,
  useAttentionDays,
  useAttentionOn,
  useBirthYear,
  useBodyOn,
  useDayLogOn,
  useDayLogs,
  useHabitLimit,
  useHabits,
  useLogs,
  useMoves,
  useToday,
} from '@/store/hooks';
import { usePersona } from '@/store/persona';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { phoneUseSupported } from '@/phone/phoneUse';
import { SignalsCard, signalsAvailable } from '@/ui/persona/Signals';
import { VitalsCard, vitalsAvailable } from '@/ui/persona/Vitals';
import { Button, Card, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';

import { applyPacks, missingHabits } from './packUi';
import { Emblem } from '@/ui/icons/Emblem';
import { Path, Svg } from '@/ui/pet/svg';
import { ProgressRing } from '@/ui/ProgressRing';
import { Food } from './Food';

const EMOJI: Record<Check['id'], string> = {
  move: '🚶',
  strength: '🏋️',
  sleep: '😴',
  plants: '🥦',
  water: '💧',
  daylight: '☀️',
  screens: '📵',
};

/** Today's year minus the year of birth, or null. */
function ageOf(birthYear: number, today: string): number | null {
  return birthYear > 0 ? Number(today.slice(0, 4)) - birthYear : null;
}

/** How full a check's ring is. For sleep debt less is better, so it empties as the debt grows. */
function share(c: Check): number {
  if (c.status === 'unknown') return 0;
  if (c.status === 'good') return 1;
  return c.id === 'sleep' ? c.goal / Math.max(1, c.value) : c.value / Math.max(1, c.goal);
}

/** Every check as a ring; the picked one opens under them with one small step. */
function Checks({ checks, first }: { checks: Check[]; first: Check }) {
  const { t } = useTranslation();
  const colors = useColors();
  const [picked, setPicked] = useState(first.id);
  const open = checks.find((c) => c.id === picked) ?? first;
  return (
    <Card>
      <View style={styles.rings}>
        {checks.map((c) => {
          const on = c.id === open.id;
          const title = t(`checkup.${c.id}.title`);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`${title}: ${t(`checkup.status.${c.status}`)}`}
              accessibilityState={{ selected: on }}
              aria-pressed={on}
              onPress={() => setPicked(c.id)}
              style={({ pressed }) => [
                styles.ring,
                { backgroundColor: on ? colors.accentSoft : colors.surface, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <View>
                <ProgressRing
                  size={62}
                  stroke={8}
                  value={share(c)}
                  tint={c.status === 'good' ? colors.done : colors.warm}
                  track={colors.border}
                >
                  <View style={{ opacity: c.status === 'unknown' ? 0.45 : 1 }}>
                    <Emblem emoji={EMOJI[c.id]} size={28} />
                  </View>
                </ProgressRing>
                {c.status === 'gap' ? null : (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: c.status === 'good' ? colors.done : colors.control,
                        borderColor: on ? colors.accentSoft : colors.surface,
                      },
                    ]}
                  >
                    <Svg width={12} height={12} viewBox="0 0 24 24">
                      <Path
                        d={c.status === 'good' ? 'M4 12.5l5.5 5.5L20 7' : 'M8 8.5a4 4 0 1 1 5.5 3.7c-1 .5-1.5 1.2-1.5 2.3M12 19v.2'}
                        stroke={c.status === 'good' ? colors.onDone : colors.surface}
                        strokeWidth={4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </Svg>
                  </View>
                )}
              </View>
              <Text numberOfLines={3} style={[type.caption, styles.ringName, { color: colors.text }]}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <CheckDetail check={open} />
    </Card>
  );
}

function CheckDetail({ check }: { check: Check }) {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const duration = useDuration();
  const store = useAppStore();
  const today = useToday();
  const habits = useHabits();
  const limit = useHabitLimit();
  const persona = usePersona();
  const bodyOn = useBodyOn();
  const dayLogOn = useDayLogOn();
  const birthYear = useBirthYear();

  const value =
    check.id === 'move'
      ? t('checkup.value.minutes', { done: f.number(check.value), goal: f.number(check.goal) })
      : check.id === 'sleep'
        ? t('checkup.value.debt', { time: duration(check.value) })
        : t('checkup.value.days', { done: f.number(check.value), goal: f.number(check.goal) });

  const fix = check.fix;
  const pack = fix && 'pack' in fix ? packById(fix.pack) : undefined;
  const who = persona ?? { ...DEFAULT_PERSONA, sleepNeed: needForAge(ageOf(birthYear, today)) };
  const missing = pack ? missingHabits(pack, who, t, today, habits) : [];

  let action: { label: string; run: () => void } | null = null;
  if (pack && missing.length > 0) {
    action = {
      label: t('checkup.addPack', { name: t(`packs.${pack.id}.name`) }),
      run: () => {
        if (applyPacks(store, [pack], who, t, today, habits, limit) > 0) celebrate();
      },
    };
  } else if (fix && 'area' in fix && fix.area === 'body') {
    action = bodyOn
      ? { label: t('checkup.openBody'), run: () => router.push('/body') }
      : { label: t('checkup.turnOnBody'), run: () => setBodyOn(store, true) };
  } else if (fix && 'area' in fix && fix.area === 'dayLog' && !dayLogOn) {
    action = { label: t('checkup.turnOnDayLog'), run: () => setDayLogOn(store, true) };
  }

  return (
    <View accessibilityLiveRegion="polite" style={[styles.detail, { borderColor: colors.border }]}>
      <Text style={[type.heading, { color: colors.text }]}>{check.status === 'unknown' ? t(`checkup.${check.id}.title`) : value}</Text>
      <Text style={[type.body, { color: colors.textMuted }]}>
        {t(`checkup.${check.id}.${check.status === 'unknown' ? 'unknown' : check.status === 'good' ? 'good' : 'change'}`)}
      </Text>
      {action && check.status !== 'good' ? <Button label={action.label} onPress={action.run} /> : null}
    </View>
  );
}

function AboutYou() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const store = useAppStore();
  const today = useToday();
  const birthYear = useBirthYear();
  const size = useBodySize();
  const [open, setOpen] = useState(size.height > 0 || size.weight > 0);
  const age = ageOf(birthYear, today);
  const year = Number(today.slice(0, 4));
  const index = bmi(size.height, size.weight);

  return (
    <Card>
      {birthYear > 0 ? (
        <Stepper
          label={t('checkup.birthYear')}
          value={birthYear}
          min={year - 100}
          max={year - 5}
          onChange={(y) => setBirthYear(store, y, today)}
          format={(y) => String(y)}
        />
      ) : (
        <Button kind="quiet" label={t('checkup.addBirthYear')} onPress={() => setBirthYear(store, year - 30, today)} />
      )}
      {open ? (
        <>
          <Stepper
            label={t('checkup.height')}
            value={size.height || 165}
            min={HEIGHT_LIMITS.min}
            max={HEIGHT_LIMITS.max}
            onChange={(height) => setBodySize(store, { height, weight: size.weight || 60 })}
            format={(n) => t('checkup.cm', { n: f.number(n) })}
          />
          <Stepper
            label={t('checkup.weight')}
            value={size.weight || 60}
            min={WEIGHT_LIMITS.min}
            max={WEIGHT_LIMITS.max}
            onChange={(weight) => setBodySize(store, { height: size.height || 165, weight })}
            format={(n) => t('checkup.kg', { n: f.number(n) })}
          />
          {index !== null && (age === null || age >= 18) ? (
            <Text style={[type.body, { color: colors.text }]}>{t('checkup.bmi', { n: f.number(index) })}</Text>
          ) : null}
          {index !== null && (age === null || age >= 18) ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.bmiRange')}</Text>
          ) : null}
          {index !== null && age !== null && age < 18 ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.bmiYoung')}</Text>
          ) : null}
          <Button
            kind="quiet"
            label={t('checkup.clearSize')}
            onPress={() => {
              setBodySize(store, { height: 0, weight: 0 });
              setOpen(false);
            }}
          />
        </>
      ) : (
        <Button kind="quiet" label={t('checkup.addSize')} onPress={() => setOpen(true)} />
      )}
    </Card>
  );
}

function HealthBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const today = useToday();
  const habits = useHabits();
  const logs = useLogs();
  const moves = useMoves();
  const bodyOn = useBodyOn();
  const dayLogs = useDayLogs();
  const dayLogOn = useDayLogOn();
  const attention = useAttentionDays();
  const attentionOn = useAttentionOn();
  const birthYear = useBirthYear();
  const personaRaw = useValue(VALUES.persona);
  const signals = useSignals();

  const checks = useMemo(
    () =>
      checkup({
        age: ageOf(birthYear, today),
        habits,
        logs,
        moves,
        bodyOn,
        dayLogs,
        dayLogOn,
        attention,
        attentionOn,
        sleepNeed: personaRaw ? sleepNeedFromText(personaRaw) : needForAge(ageOf(birthYear, today)),
        signals,
        today,
      }),
    [birthYear, today, habits, logs, moves, bodyOn, dayLogs, dayLogOn, attention, attentionOn, personaRaw, signals],
  );
  // Gaps first, then what can't be told yet, then what's going well.
  const order = { gap: 0, unknown: 1, good: 2 } as const;
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);
  const good = checks.filter((c) => c.status === 'good').length;
  const signalsInfo = [
    signalsAvailable ? t('checkup.signals.intro') : '',
    phoneUseSupported ? t('checkup.signals.phoneHint') : '',
    t('checkup.signals.computerHint'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return (
    <Screen
      back
      title={t('checkup.title')}
      scene="health"
      say={t('checkup.summary', { good: f.number(good), count: checks.length, total: f.number(checks.length) })}
      info={`${t('checkup.intro')}\n\n${t('checkup.sources')}`}
    >
      <Checks checks={checks} first={sorted[0]!} />
      <SectionTitle info={signalsInfo}>{t(signalsAvailable ? 'checkup.signals.title' : 'checkup.signals.titleComputer')}</SectionTitle>
      <SignalsCard />
      {vitalsAvailable ? <VitalsCard /> : null}
      <SectionTitle info={(['plants', 'water', 'salt', 'sugar'] as const).map((k) => t(`checkup.food.${k}`)).join('\n\n')}>
        {t('checkup.foodTitle')}
      </SectionTitle>
      <Food />

      <SectionTitle info={t('checkup.aboutHint')}>{t('checkup.aboutTitle')}</SectionTitle>
      <AboutYou />
    </Screen>
  );
}

export function HealthScreen() {
  return (
    <AreaStrings>
      <HealthBody />
    </AreaStrings>
  );
}

const styles = StyleSheet.create({
  rings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: space.sm },
  ring: { width: '25%', minWidth: 80, alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.lg },
  ringName: { textAlign: 'center' },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detail: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, gap: space.sm },
});
