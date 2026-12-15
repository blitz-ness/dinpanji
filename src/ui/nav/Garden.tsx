import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { reviewDue } from '@/core/habits/review';
import { useHabits, useReviews, useToday, useWeekStart } from '@/store/hooks';

import { SectionTitle } from '../components';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { useAreas, type Area, type Door } from './areas';
import { Icon } from './Icon';
import { Tile, TileGrid } from './Tile';

function go(door: Door) {
  if ('href' in door) router.push(door.href);
  else router.navigate({ pathname: '/', params: { bud: door.bud } });
}

/** Asks before an area is turned on, with the few lines that say what it adds. */
function askToPlant(title: string, body: string, yes: string, no: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: no, style: 'cancel', onPress: () => resolve(false) },
      { text: yes, onPress: () => resolve(true) },
    ]),
  );
}

/**
 * The Life tab: everything you can do, each in a fixed spot. Focus, Breathe and Stretch sit on top,
 * then a tile for each area that is on, then the areas that are off as seeds to plant.
 */
export function GardenBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const areas = useAreas();
  const habits = useHabits();
  const reviews = useReviews();
  const today = useToday();
  const weekStart = useWeekStart();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const seeds = areas.filter((a) => !a.on);

  const plant = async (area: Area) => {
    if (typeof area.plant !== 'function') {
      router.push(area.plant as Href);
      return;
    }
    const name = t(`areaSettings.${area.key}`);
    const yes = await askToPlant(t('nav.plantTitle', { name }), t(`areaSettings.${area.key}Hint`), t('nav.plant'), t('common.cancel'));
    if (yes) area.plant();
  };

  return (
    <>
      <View style={styles.quick}>
        <QuickKey
          icon="focus"
          label={t('life.quick.focus')}
          onPress={() => router.push({ pathname: '/focus', params: { minutes: '25' } })}
        />
        <QuickKey
          icon="calm"
          label={t('life.quick.breathe')}
          onPress={() => router.push({ pathname: '/breathe', params: { minutes: '1' } })}
        />
        <QuickKey icon="stretch" label={t('life.quick.stretch')} onPress={() => router.push('/stretch')} />
      </View>

      <TileGrid>
        {areas
          .filter((a) => a.on)
          .flatMap((a) =>
            a.tiles.map((tile) => (
              <Tile
                key={tile.name}
                icon={tile.icon}
                label={t(`nav.${tile.name}`)}
                tint={
                  a.key === 'compass' || a.key === 'people' || a.key === 'money'
                    ? 'warm'
                    : a.tiles.length > 1 || a.key === 'reflect'
                      ? 'sky'
                      : 'green'
                }
                onPress={() => go(tile.door)}
              />
            )),
          )}
        <Tile
          icon="review"
          label={t('nav.review')}
          dot={due !== null}
          dotLabel={t('nav.waiting', { name: t('nav.review') })}
          onPress={() => router.push('/review')}
        />
      </TileGrid>

      {seeds.length > 0 ? (
        <>
          <SectionTitle icon={<Icon name="sprout" color={colors.textMuted} size={18} />}>{t('nav.seeds')}</SectionTitle>
          <TileGrid>
            {seeds.map((a) => (
              <Tile key={a.key} seed icon={a.icon} label={t(`nav.${a.key}`)} onPress={() => void plant(a)} />
            ))}
          </TileGrid>
        </>
      ) : null}
    </>
  );
}

/** A big round start key: Focus, Breathe or Stretch, straight from Life. */
function QuickKey({ icon, label, onPress }: { icon: 'focus' | 'calm' | 'stretch'; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.quickKey}>
      <View style={[styles.quickBlob, { backgroundColor: colors.accent }]}>
        <Icon name={icon} color={colors.accentText} size={28} />
      </View>
      <Text style={[type.label, styles.center, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', gap: space.md },
  quickKey: { flex: 1, alignItems: 'center', gap: space.sm, paddingVertical: space.md, borderRadius: radius.xl },
  quickBlob: { width: 64, height: 64, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
