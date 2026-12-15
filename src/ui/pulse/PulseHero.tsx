/**
 * The top of Today in the Pulse look: two rings, habits outside and Charge
 * inside, with the pet in the middle, over a sky that follows the hour and
 * the Charge. Under it, three small tiles for last night's sleep, resting
 * heart rate and today's steps, when the phone has read them. See ADR 52.
 *
 * From 9 at night the hero folds to a small row, so the evening list sits
 * higher, and the tiles leave out what the person chose not to count.
 *
 * Today loads this with import(), so on the web it stays out of the first load.
 */
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { charge as readCharge, sleepPart, STEP_GOAL, type Charge } from '@/core/charge/charge';
import { chargeSkip, type Count } from '@/core/charge/counts';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import type { PetState } from '@/core/pet';
import { useDayLogs, type PetSettings } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { useVitals } from '@/store/vitals';

import { useDuration, useFormat } from '../format';
import { PetArt } from '../pet/PetArt';
import { usePetText } from '../pet/usePetText';
import { Circle, Defs, LinearGradient, Path, Rect, Stop, Svg } from '../pet/svg';
import { ProgressRing } from '../ProgressRing';
import { useColors, useElevation } from '../theme';
import { radius, space, type } from '../tokens';

const OUTER = 236;
const INNER = 192;
const PET = 120;
const SKY_HEIGHT = 300;
const SMALL_OUTER = 104;
const SMALL_INNER = 76;
const SMALL_PET = 56;

/** Light-mode skies, top to bottom, by the part of the day; a low Charge turns them to soft lilac. */
const SKIES = {
  dawn: ['#CFE1FF', '#E8EEFF', '#FFEBD3'],
  day: ['#BFE0FF', '#E1EEFF', '#F2F4F9'],
  dusk: ['#D9D2FF', '#F0E4FA', '#FFD9C2'],
  night: ['#B9B3F5', '#DCD3F7', '#F6E3EF'],
  rest: ['#DCD6FF', '#ECE8FF', '#F4F1FF'],
} as const;

export type SkyPart = keyof typeof SKIES;

/** Which sky to draw at this hour, with this Charge. */
export function skyFor(hour: number, level: Charge['level'] | null): SkyPart {
  if (hour >= 21 || hour < 5) return 'night';
  if (level === 'low') return 'rest';
  if (hour < 11) return 'dawn';
  if (hour < 17) return 'day';
  return 'dusk';
}

export interface PulseHeroProps {
  pet: PetState;
  settings: PetSettings;
  celebrate: number;
  done: number;
  due: number;
  today: string;
  hour: number;
  /** What the person chose to count; null means everything. */
  counts: Count[] | null;
  /** Told the Charge level each time it changes, so Today can lead with tiny versions on a low day. */
  onLevel?: (level: Charge['level'] | null) => void;
}

export function PulseHero({ pet, settings, celebrate, done, due, today, hour, counts, onLevel }: PulseHeroProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const colors = useColors();
  const raised = useElevation();
  const dark = useColorScheme() === 'dark';
  const text = usePetText(pet, settings.name);
  const dayLogs = useDayLogs();
  const signals = useSignals();
  const vitals = useVitals();
  const need = sleepNeedFromText(useValue(VALUES.persona));
  const skip = useMemo(() => chargeSkip(counts), [counts]);
  const charge = useMemo(
    () => readCharge({ today, dayLogs, signals, vitals, sleepNeed: need, skip }),
    [today, dayLogs, signals, vitals, need, skip],
  );
  const level = charge?.level ?? null;
  useEffect(() => onLevel?.(level), [onLevel, level]);
  const counted = (c: Count) => counts === null || counts.includes(c);

  const share = due === 0 ? 0 : Math.min(1, done / due);
  const sky = skyFor(hour, charge?.level ?? null);
  const stops = dark ? [colors.sky1, colors.skyMid, colors.sky2] : SKIES[sky];
  const night = sky === 'night';
  const track = dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.6)';
  const pillBg = dark ? 'rgba(16,20,31,0.72)' : 'rgba(255,255,255,0.8)';

  const sleep = dayLogs.find((d) => d.day === today)?.sleep ?? 0;
  const restingHr = signals.find((s) => s.day === today)?.restingHr ?? 0;
  const steps = vitals.find((v) => v.day === today)?.steps ?? 0;
  const heart = charge?.parts.find((p) => p.part === 'heart')?.value ?? null;
  const tiles = [
    sleep > 0 && counted('sleep')
      ? {
          key: 'sleep',
          icon: MOON,
          tint: colors.charge,
          value: duration(sleep),
          fill: sleepPart(sleep, need) ?? 0,
          label: t('pulse.sleep', { time: duration(sleep) }),
        }
      : null,
    restingHr > 0 && counted('heart')
      ? {
          key: 'heart',
          icon: HEART,
          tint: colors.heart,
          value: f.number(restingHr),
          fill: heart,
          label: t('pulse.restingHr', { bpm: f.number(restingHr) }),
        }
      : null,
    steps > 0 && counted('steps')
      ? {
          key: 'steps',
          icon: STEPS,
          tint: colors.done,
          value: f.number(steps),
          fill: Math.min(1, steps / STEP_GOAL),
          label: t('pulse.steps', { steps: f.number(steps) }),
        }
      : null,
  ].filter((x) => x !== null);

  const habitsText = due === 0 ? null : t('pulse.habits', { done: f.number(done), total: f.number(due) });
  const chargeText = charge ? t('pulse.charge', { score: f.number(charge.score) }) : null;
  const mood = night ? t('pulse.windDown') : charge ? t(`pulse.level.${charge.level}`) : null;
  const summary = [habitsText, chargeText, mood].filter(Boolean).join('. ');
  const label = summary ? `${summary}. ${text.description}` : text.description;

  if (night) {
    // Evening: a small row, so the list of what is left sits higher.
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={t('today.petHint')}
        onPress={() => router.push('/pet')}
        style={[styles.compact, { backgroundColor: colors.surface }, raised]}
      >
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <ProgressRing size={SMALL_OUTER} stroke={10} value={share} track={colors.surfaceMuted} tint={colors.done}>
            {charge ? (
              <ProgressRing size={SMALL_INNER} stroke={8} value={charge.score / 100} track={colors.surfaceMuted} tint={colors.charge}>
                <Middle hidden={settings.hidden} pet={pet} settings={settings} celebrate={celebrate} share={share} size={SMALL_PET} />
              </ProgressRing>
            ) : (
              <Middle hidden={settings.hidden} pet={pet} settings={settings} celebrate={celebrate} share={share} size={SMALL_PET} />
            )}
          </ProgressRing>
        </View>
        <View style={styles.compactText} importantForAccessibility="no-hide-descendants">
          {due > 0 ? (
            <Text style={[styles.count, { color: colors.text }]}>
              {f.number(done)}
              <Text style={{ color: colors.textMuted }}>/{f.number(due)}</Text>
            </Text>
          ) : null}
          <View style={styles.compactRow}>
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Path d={MOON} fill={colors.accent} />
            </Svg>
            <Text style={[type.label, { color: colors.accent }]}>{mood}</Text>
          </View>
          {chargeText ? <Text style={[type.caption, { color: colors.textMuted }]}>{chargeText}</Text> : null}
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.hero}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.date, { color: colors.text }]} numberOfLines={1}>
          {f.longDate(today)}
        </Text>
        {mood ? (
          <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Path d={night ? MOON : SUN} fill={colors.accent} />
            </Svg>
            <Text style={[type.label, { color: colors.accent }]}>{mood}</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={t('today.petHint')}
        onPress={() => router.push('/pet')}
        style={styles.sky}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="pulse-sky" x1="0" y1="0" x2="0.35" y2="1">
                <Stop offset="0" stopColor={stops[0]} />
                <Stop offset="0.45" stopColor={stops[1]} />
                <Stop offset="1" stopColor={stops[2]} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={100} height={100} fill="url(#pulse-sky)" />
          </Svg>
          <View style={styles.sun}>
            <Svg width={92} height={92} viewBox="0 0 92 92">
              {night ? (
                <Path d="M60 20a28 28 0 1 0 14 38A24 24 0 0 1 60 20z" fill={dark ? '#E9E3FF' : '#FFFFFF'} opacity={0.9} />
              ) : (
                <>
                  <Circle cx={46} cy={46} r={44} fill="#FFE3A8" opacity={0.5} />
                  <Circle cx={46} cy={46} r={21} fill="#FFC95C" />
                </>
              )}
            </Svg>
          </View>
          <View style={styles.cloud}>
            <Svg width={64} height={24} viewBox="0 0 64 24">
              <Path d="M4 22h56a12 12 0 0 0-12-12 16 16 0 0 0-30 3 9 9 0 0 0-14 9z" fill="#FFFFFF" opacity={dark ? 0.12 : 0.85} />
            </Svg>
          </View>
        </View>

        <View style={styles.rings} pointerEvents="none">
          <ProgressRing size={OUTER} stroke={16} value={share} track={track} tint={colors.done}>
            {charge ? (
              <ProgressRing size={INNER} stroke={12} value={charge.score / 100} track={track} tint={colors.charge}>
                <Middle hidden={settings.hidden} pet={pet} settings={settings} celebrate={celebrate} share={share} />
              </ProgressRing>
            ) : (
              <Middle hidden={settings.hidden} pet={pet} settings={settings} celebrate={celebrate} share={share} />
            )}
          </ProgressRing>
        </View>

        <View style={styles.pills} pointerEvents="none">
          {chargeText ? (
            <View style={[styles.pill, { backgroundColor: pillBg }]}>
              <View style={[styles.dot, { backgroundColor: colors.charge }]} />
              <Text style={[type.label, { color: colors.text }]}>{chargeText}</Text>
            </View>
          ) : null}
          {habitsText ? (
            <View style={[styles.pill, { backgroundColor: pillBg }]}>
              <View style={[styles.dot, { backgroundColor: colors.done }]} />
              <Text style={[type.label, { color: colors.text }]}>{habitsText}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {tiles.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('pulse.statsHint')}
          onPress={() => router.push('/health')}
          style={styles.tiles}
        >
          {tiles.map((tile) => (
            <View
              key={tile.key}
              accessible
              accessibilityLabel={tile.label}
              style={[styles.tile, raised, { backgroundColor: colors.surface }]}
            >
              <View style={styles.tileTop}>
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path d={tile.icon} fill={tile.tint} />
                </Svg>
                <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
                  {tile.value}
                </Text>
              </View>
              {tile.fill !== null ? (
                <View style={[styles.bar, { backgroundColor: colors.surfaceMuted }]}>
                  <View style={[styles.bar, { width: `${Math.round(Math.max(0.04, tile.fill) * 100)}%`, backgroundColor: tile.tint }]} />
                </View>
              ) : null}
            </View>
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}

/** The pet, or with the pet hidden the day's share as a big number. */
function Middle({
  hidden,
  pet,
  settings,
  celebrate,
  share,
  size = PET,
}: {
  hidden: boolean;
  pet: PetState;
  settings: PetSettings;
  celebrate: number;
  share: number;
  size?: number;
}) {
  const f = useFormat();
  const colors = useColors();
  if (hidden) return <Text style={[size === PET ? styles.big : styles.count, { color: colors.text }]}>{f.percent(share)}</Text>;
  return (
    <PetArt
      stage={pet.stage}
      mood={pet.mood}
      color={settings.color}
      traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
      size={size}
      celebrate={celebrate}
    />
  );
}

const SUN = 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM11 1h2v3h-2zM11 20h2v3h-2zM1 11h3v2H1zM20 11h3v2h-3z';
const MOON = 'M15.5 3.2A9 9 0 1 0 20.8 15 7.5 7.5 0 0 1 15.5 3.2z';
const HEART = 'M12 21s-7.5-4.6-9.5-9.3C1 8 3.4 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.2C19.5 16.4 12 21 12 21z';
const STEPS =
  'M8.5 2C6.6 2 5.5 4.3 5.5 7c0 2.2.8 3.5 1 5.5h4c.3-2.4 1-3.6 1-5.8C11.5 4 10.4 2 8.5 2zM6.6 14h3.8v1.7a1.9 1.9 0 0 1-3.8 0zM15.5 8c-1.9 0-3 2.3-3 5 0 2.2.8 3.5 1 5.5h4c.3-2.4 1-3.6 1-5.8C18.5 10 17.4 8 15.5 8zM13.6 20h3.8v.2a1.9 1.9 0 0 1-3.8 0z';

const styles = StyleSheet.create({
  hero: { gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 44 },
  date: { fontSize: 22, lineHeight: 28, fontWeight: '800', flexShrink: 1 },
  sky: { height: SKY_HEIGHT, borderRadius: 34, overflow: 'hidden', alignItems: 'center' },
  sun: { position: 'absolute', top: 8, right: 8 },
  cloud: { position: 'absolute', top: 40, left: 22 },
  rings: { marginTop: 16 },
  pills: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  compact: { flexDirection: 'row', alignItems: 'center', gap: space.lg, borderRadius: 28, padding: space.md, minHeight: 128 },
  compactText: { flex: 1, gap: 4 },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontSize: 28, lineHeight: 34, fontWeight: '800', fontVariant: ['tabular-nums'] },
  big: { fontSize: 40, lineHeight: 48, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minHeight: 78, borderRadius: 22, padding: space.md, justifyContent: 'space-between', gap: space.sm },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileValue: { fontSize: 17, lineHeight: 22, fontWeight: '800', flexShrink: 1 },
  bar: { height: 6, borderRadius: 3 },
});
