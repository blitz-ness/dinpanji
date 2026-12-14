import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { greetingKey } from '@/core/greeting';
import type { PetState } from '@/core/pet';
import type { PetSettings } from '@/store/hooks';

import { Card, ProgressBar } from './components';
import { useFormat } from './format';
import { PetArt } from './pet/PetArt';
import { usePetText } from './pet/usePetText';
import { ProgressRing } from './ProgressRing';
import { useColors, useElevation } from './theme';
import { radius, space, type } from './tokens';

// The sky, hills and flowers are decoration, so they load after the rest of Today.
const GardenBackdrop = lazy(() => import('./GardenBackdrop').then((m) => ({ default: m.GardenBackdrop })));

const PET = 148;

/**
 * The top of Today: a small garden where the pet lives. Each habit due today is a sprout that
 * flowers as the day's habits get done, and the strip under it counts them.
 * With the pet hidden, a ring and a number stand in for the garden.
 */
export function TodayHero({
  pet,
  settings,
  celebrate,
  done,
  due,
  today,
  hour,
}: {
  pet: PetState;
  settings: PetSettings;
  celebrate: number;
  done: number;
  due: number;
  today: string;
  hour: number;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const raised = useElevation();
  const text = usePetText(pet, settings.name);
  const share = due === 0 ? 0 : Math.min(1, done / due);
  const summary = due === 0 ? null : done >= due ? t('today.allDone') : t('today.summary', { done: f.number(done), total: f.number(due) });

  const strip = summary ? (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={summary}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={styles.strip}
    >
      <Text style={[type.bodyStrong, styles.grow, { color: colors.accent }]} numberOfLines={1}>
        {summary}
      </Text>
      {due <= 8 ? (
        <View style={styles.segments} importantForAccessibility="no-hide-descendants">
          {Array.from({ length: due }, (_, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: i < done ? colors.accent : colors.surfaceMuted }]} />
          ))}
        </View>
      ) : (
        <View style={styles.bar} importantForAccessibility="no-hide-descendants">
          <ProgressBar value={share} label={summary} />
        </View>
      )}
    </View>
  ) : null;

  return (
    <View style={styles.hero}>
      <View>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          {t(`today.greet.${greetingKey(hour)}`)}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>{f.longDate(today)}</Text>
      </View>
      {settings.hidden ? (
        <Card style={styles.hidden}>
          <ProgressRing size={96} stroke={12} value={share}>
            <Text style={[type.heading, { color: colors.text }]}>{f.number(Math.round(share * 100))}%</Text>
          </ProgressRing>
          <View style={styles.grow}>{strip}</View>
        </Card>
      ) : (
        <View style={[styles.card, raised, { backgroundColor: colors.surface }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text.description}
            accessibilityHint={t('today.petHint')}
            onPress={() => router.push('/pet')}
            style={[styles.scene, { backgroundColor: colors.sky2 }]}
          >
            <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" pointerEvents="none">
              <Suspense fallback={null}>
                <GardenBackdrop due={due} share={share} />
              </Suspense>
            </View>
            <View style={styles.pet} pointerEvents="none">
              <PetArt
                stage={pet.stage}
                mood={pet.mood}
                color={settings.color}
                traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
                size={PET}
                celebrate={celebrate}
              />
            </View>
            <View style={[styles.bubble, { backgroundColor: colors.surface }]} pointerEvents="none">
              <Text style={[type.caption, { color: colors.text }]} numberOfLines={4}>
                {text.mood}
              </Text>
            </View>
          </Pressable>
          {strip}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md },
  grow: { flex: 1 },
  card: { borderRadius: radius.xxl, overflow: 'hidden' },
  scene: { height: 176, overflow: 'hidden' },
  pet: { position: 'absolute', left: 0, right: 0, top: 10, alignItems: 'center' },
  bubble: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    maxWidth: '34%',
    paddingHorizontal: space.sm + 2,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderBottomLeftRadius: 4,
  },
  strip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { width: 18, height: 10, borderRadius: radius.full },
  bar: { width: 96 },
  hidden: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
});
