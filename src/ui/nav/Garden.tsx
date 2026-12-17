import { router } from 'expo-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { reviewDue } from '@/core/habits/review';
import { currentOrNext } from '@/core/pause/pause';
import { areasFor } from '@/core/persona/setup';
import { lifeArea, useLifeNow } from '@/reminders/lifeNow';
import { requestPermission } from '@/reminders/notify';
import { useHabits, usePauses, useReviews, useToday, useWeekStart } from '@/store/hooks';
import { usePersona } from '@/store/persona';

import { Button, Card, IconSquare, Info, SectionTitle } from '../components';
import { useColors } from '../theme';
import { maxContentWidth, space, type } from '../tokens';
import { useAreas, type AreaKey } from './areas';
import { Icon } from './Icon';
import { Orb } from '../world/Orb';
import { Sheet } from '../world/Sheet';
import { SkyBack } from '../world/SkyBack';

// These show only when they have something for today, so they load after the tiles.
const NotebookCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.NotebookCard })));
const ResetCard = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetCard })));
const PeopleCard = lazy(() => import('@/ui/people/PeopleCard').then((m) => ({ default: m.PeopleCard })));
const RecallCard = lazy(() => import('@/ui/reading/area').then((m) => ({ default: m.RecallCard })));
const MoneyCard = lazy(() => import('@/ui/money/area').then((m) => ({ default: m.MoneyCard })));

/** Under the sky of Life: anything due today, then one new area to try. */
export function GardenBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const areas = useAreas();
  const today = useToday();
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
      <Suspense fallback={null}>
        {on('reflect') ? <NotebookCard today={today} /> : null}
        {on('attention') ? <ResetCard today={today} /> : null}
        {on('people') ? <PeopleCard today={today} /> : null}
        {on('reading') ? <RecallCard today={today} /> : null}
        {on('money') ? <MoneyCard today={today} /> : null}
      </Suspense>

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
            <View style={[styles.offer, styles.wrap]}>
              <Button
                style={styles.fill}
                label={t('life.turnOn')}
                onPress={() => {
                  offer.plant?.();
                  void requestPermission().catch(() => undefined);
                }}
              />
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

/** The sky over Life: three quick starts, then a small planet for every area that is on. */
export function LifeSky() {
  const { t } = useTranslation();
  const areas = useAreas();
  const { ask } = useLifeNow();
  const habits = useHabits();
  const reviews = useReviews();
  const today = useToday();
  const weekStart = useWeekStart();
  const due = useMemo(() => reviewDue(habits, reviews, today, weekStart), [habits, reviews, today, weekStart]);
  const pauses = usePauses();
  const resting = useMemo(() => currentOrNext(pauses, today) !== null, [pauses, today]);
  return (
    <View style={styles.sky}>
      <SkyBack sky="night" orb={false} />
      <View style={styles.orbs}>
        <Orb
          big
          icon="focus"
          tint="indigo"
          label={t('life.quick.focus')}
          onPress={() => router.push({ pathname: '/focus', params: { minutes: '25' } })}
        />
        <Orb
          big
          icon="calm"
          tint="teal"
          label={t('life.quick.breathe')}
          onPress={() => router.push({ pathname: '/breathe', params: { minutes: '1' } })}
        />
        <Orb big icon="stretch" tint="pink" label={t('life.quick.stretch')} onPress={() => router.push('/stretch')} />

        <Orb icon="sprout" tint="blue" label={t('nav.quiet')} onPress={() => router.push('/quiet')} />
        {areas
          .filter((a) => a.on)
          .map((a) => (
            <Orb
              key={a.key}
              icon={a.icon}
              label={t(`nav.${a.key}`)}
              tint={a.tint}
              waiting={ask !== null && lifeArea(ask) === a.key}
              waitingLabel={t('nav.waiting', { name: t(`nav.${a.key}`) })}
              onPress={() => router.push(a.href)}
            />
          ))}
        <Orb
          icon="review"
          tint="red"
          label={t('nav.review')}
          waiting={due !== null}
          waitingLabel={t('nav.waiting', { name: t('nav.review') })}
          onPress={() => router.push('/review')}
        />
        <Orb
          icon="rest"
          label={t('nav.rest')}
          tint="teal"
          waiting={resting}
          waitingLabel={t('pause.open')}
          onPress={() => router.push('/pause')}
        />
      </View>
      <Sheet />
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { paddingTop: space.md, paddingBottom: 46, alignItems: 'center' },
  orbs: {
    width: '100%',
    maxWidth: maxContentWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: space.xl,
    paddingHorizontal: space.sm,
  },
  wrap: { flexWrap: 'wrap' },
  offer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
  fill: { flexGrow: 1 },
});
