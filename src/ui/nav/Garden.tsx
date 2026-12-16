import { router } from 'expo-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { reviewDue } from '@/core/habits/review';
import { currentOrNext } from '@/core/pause/pause';
import { areasFor } from '@/core/persona/setup';
import { useHabits, usePauses, useReviews, useToday, useWeekStart } from '@/store/hooks';
import { usePersona } from '@/store/persona';

import { Button, Card, IconSquare, Info, SectionTitle } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { useAreas, type AreaKey } from './areas';
import { Icon } from './Icon';
import { Tile, TileGrid } from './Tile';

// These show only when they have something for today, so they load after the tiles.
const NotebookCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.NotebookCard })));
const ResetCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetCard })));
const PeopleCard = lazy(() => import('@/ui/people/PeopleCard').then((m) => ({ default: m.PeopleCard })));
const MoneyCard = lazy(() => import('@/ui/money/area').then((m) => ({ default: m.MoneyCard })));

/**
 * The Life tab: everything you can do, each in a fixed spot. Focus, Breathe and Stretch sit on top,
 * then anything due today, a tile for each area that is on, and one new area to try.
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
  const pauses = usePauses();
  const resting = useMemo(() => currentOrNext(pauses, today) !== null, [pauses, today]);
  const on = (key: AreaKey) => areas.some((a) => a.key === key && a.on);
  const seeds = areas.filter((a) => !a.on && a.plant);

  // One area is offered at a time, those that suit the person's goals first; the rest wait in Choose areas.
  const persona = usePersona();
  const [passed, setPassed] = useState(0);
  const suits: readonly string[] = persona ? areasFor(persona) : [];
  const offers = [...seeds.filter((a) => suits.includes(a.key)), ...seeds.filter((a) => !suits.includes(a.key))];
  const offer = offers[passed % Math.max(1, offers.length)];

  return (
    <>
      <TileGrid>
        <Tile
          fill
          icon="focus"
          tint="indigo"
          label={t('life.quick.focus')}
          onPress={() => router.push({ pathname: '/focus', params: { minutes: '25' } })}
        />
        <Tile
          fill
          icon="calm"
          tint="teal"
          label={t('life.quick.breathe')}
          onPress={() => router.push({ pathname: '/breathe', params: { minutes: '1' } })}
        />
        <Tile fill icon="stretch" tint="pink" label={t('life.quick.stretch')} onPress={() => router.push('/stretch')} />
      </TileGrid>

      <Suspense fallback={null}>
        {on('reflect') ? <NotebookCard today={today} /> : null}
        {on('attention') ? <ResetCard today={today} /> : null}
        {on('people') ? <PeopleCard today={today} /> : null}
        {on('money') ? <MoneyCard today={today} /> : null}
      </Suspense>

      <TileGrid>
        {areas
          .filter((a) => a.on)
          .map((a) => (
            <Tile key={a.key} icon={a.icon} label={t(`nav.${a.key}`)} tint={a.tint} onPress={() => router.push(a.href)} />
          ))}
        <Tile
          icon="review"
          tint="red"
          label={t('nav.review')}
          dot={due !== null}
          dotLabel={t('nav.waiting', { name: t('nav.review') })}
          onPress={() => router.push('/review')}
        />
        <Tile
          icon="rest"
          label={t('nav.rest')}
          tint="teal"
          dot={resting}
          dotLabel={t('pause.open')}
          onPress={() => router.push('/pause')}
        />
      </TileGrid>

      {offer ? (
        <>
          <SectionTitle>{t('life.offer')}</SectionTitle>
          <Card>
            <View style={styles.offer}>
              <IconSquare tint={offer.tint} size={44}>
                <Icon name={offer.icon} color="#FFFFFF" size={28} />
              </IconSquare>
              <Text accessibilityLiveRegion="polite" style={[type.heading, styles.grow, { color: colors.text }]}>
                {t(`areaSettings.${offer.key}`)}
              </Text>
              <Info title={t(`areaSettings.${offer.key}`)} text={t(`areaSettings.${offer.key}Hint`)} />
            </View>
            <View style={styles.offer}>
              <Button style={styles.grow} label={t('life.turnOn')} onPress={() => offer.plant?.()} />
              <Button
                kind="quiet"
                label={offers.length > 1 ? t('life.another') : t('garden.chooseAreas')}
                onPress={() => (offers.length > 1 ? setPassed((n) => n + 1) : router.push('/prefs/areas'))}
              />
            </View>
          </Card>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  offer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
});
