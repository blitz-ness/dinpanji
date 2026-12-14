import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { reviewDue } from '@/core/habits/review';
import { useHabits, useReviews, useToday, useWeekStart } from '@/store/hooks';

import { Card, SectionTitle } from '../components';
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
 * The Garden tab: everything you can do, each in a fixed spot. The focus timer sits on top,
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
      <Pressable accessibilityRole="button" accessibilityLabel={t('focus.title')} onPress={() => router.push('/focus')}>
        <Card style={styles.focus}>
          <View style={[styles.focusBlob, { backgroundColor: colors.accentSoft }]}>
            <Icon name="focus" color={colors.accent} size={30} />
          </View>
          <Text style={[type.heading, styles.grow, { color: colors.text }]}>{t('focus.title')}</Text>
          <View style={[styles.play, { backgroundColor: colors.accent }]}>
            <Icon name="play" color={colors.accentText} size={22} />
          </View>
        </Card>
      </Pressable>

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

const styles = StyleSheet.create({
  focus: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  focusBlob: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  play: { width: 48, height: 48, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
});
