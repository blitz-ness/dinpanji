import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { reviewDue } from '@/core/habits/review';
import { currentOrNext } from '@/core/pause/pause';
import { useAppStore, useHabits, usePauses, usePet, usePetSettings, useReviews, useToday, useWeekStart } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Button, Card, Chevron, ProgressBar } from '../components';
import { PetArt } from '../pet/PetArt';
import { usePetText } from '../pet/usePetText';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { Tile, TileGrid } from './Tile';

/**
 * The top of the You tab: your companion and how it is growing, then a tile each for your
 * profile, your health, the weekly review and a gentle season. Progress follows under it.
 */
export function YouTop() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const pet = usePet();
  const settings = usePetSettings();
  const text = usePetText(pet, settings.name);
  const habits = useHabits();
  const reviews = useReviews();
  const pauses = usePauses();
  const today = useToday();
  const weekStart = useWeekStart();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const resting = useMemo(() => currentOrNext(pauses, today) !== null, [pauses, today]);

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={text.description} onPress={() => router.push('/pet')}>
        <Card style={styles.pet}>
          <View style={[styles.petStage, { backgroundColor: colors.sky2 }]} importantForAccessibility="no-hide-descendants">
            <PetArt
              stage={pet.stage}
              mood={pet.mood}
              color={settings.color}
              traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
              size={76}
            />
          </View>
          <View style={styles.grow}>
            <Text style={[type.heading, { color: colors.text }]} numberOfLines={1}>
              {text.displayName}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {text.stage}
            </Text>
            <ProgressBar value={pet.progress} label={text.next} />
          </View>
          <Chevron color={colors.textMuted} />
        </Card>
      </Pressable>

      <TileGrid>
        <Tile icon="profile" label={t('nav.profile')} tint="warm" onPress={() => router.push('/profile')} />
        <Tile icon="health" label={t('nav.health')} tint="warm" onPress={() => router.push('/health')} />
        <Tile
          icon="review"
          label={t('nav.review')}
          dot={due !== null}
          dotLabel={t('nav.waiting', { name: t('nav.review') })}
          onPress={() => router.push('/review')}
        />
        <Tile icon="rest" label={t('nav.rest')} tint="sky" dot={resting} onPress={() => router.push('/pause')} />
      </TileGrid>

      <Button
        kind="quiet"
        label={t('counts.change')}
        onPress={() => {
          store.setValue(VALUES.pulseCountsOpen, true);
          router.navigate('/');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  pet: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  petStage: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  grow: { flex: 1, gap: space.xs },
});
