/** The top of Trends: every day with something done in the last 30, as a planet of its own. */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { dailySummary } from '@/core/habits/stats';
import { galaxyOf, type DayPlanet } from '@/core/world/galaxy';
import { useHabits, useLogs, useToday } from '@/store/hooks';

import { useFormat } from '../format';
import { tick } from '../motion';
import { Circle, G, Path, Rect, Svg } from '../pet/svg';
import { radius, space, type, world } from '../tokens';
import { Sheet } from './Sheet';
import { SkyBack } from './SkyBack';

const DAYS = 30;
const HEIGHT = 400;

export function Galaxy() {
  const { t } = useTranslation();
  const f = useFormat();
  const today = useToday();
  const habits = useHabits();
  const logs = useLogs();
  const planets = useMemo(() => galaxyOf(dailySummary(habits, logs, today, DAYS)), [habits, logs, today]);
  const [day, setDay] = useState<string | null>(null);
  const picked = planets.find((p) => p.day === day) ?? null;
  const width = Math.min(useWindowDimensions().width, 560);
  const count = t('world.planets', { count: planets.length, n: f.number(planets.length) });
  const about = (p: DayPlanet) => t('world.day', { date: f.shortDate(p.day), done: f.number(p.done) });
  return (
    <View style={styles.sky}>
      <SkyBack sky="night" orb={false} />
      <Text accessibilityLiveRegion="polite" style={[type.heading, styles.words]}>
        {picked ? about(picked) : planets.length > 0 ? count : t('world.noPlanets')}
      </Text>
      <View style={[styles.space, { width }]}>
        {planets.map((p, i) => {
          const size = 30 + p.share * 26 + (i === 0 ? 14 : 0);
          return (
            <Pressable
              key={p.day}
              accessibilityRole="button"
              accessibilityLabel={about(p)}
              aria-pressed={p.day === day}
              hitSlop={4}
              onPress={() => {
                tick();
                setDay(p.day === day ? null : p.day);
              }}
              style={[
                styles.planet,
                p.day === day && styles.picked,
                {
                  width: size,
                  height: size,
                  left: width / 2 + p.x * (width / 2 - 34) - size / 2,
                  top: (HEIGHT - 80) / 2 + p.y * ((HEIGHT - 80) / 2 - 34) - size / 2,
                },
              ]}
            >
              <DayBall planet={p} />
            </Pressable>
          );
        })}
      </View>
      <Sheet />
    </View>
  );
}

/** A tiny planet with one little tree for each habit done that day, up to seven. */
function DayBall({ planet }: { planet: DayPlanet }) {
  const color = world.planets[Number(planet.day.slice(-2)) % world.planets.length]!;
  const trees = Math.min(7, planet.done);
  return (
    <Svg width="100%" height="100%" viewBox="-30 -30 60 60">
      {Array.from({ length: trees }, (_, k) => (
        <G key={k} rotation={(k - (trees - 1) / 2) * 34} origin="0, 0">
          <Rect x={-1.2} y={-25} width={2.4} height={6} fill={world.trunk} />
          <Circle cx={0} cy={-25} r={4.6} fill={world.crowns[0]} />
        </G>
      ))}
      <Circle cx={0} cy={0} r={20} fill={color} />
      <Circle cx={-6} cy={-6} r={4.6} fill="#FFFFFF" fillOpacity={0.35} />
      <Circle cx={8} cy={3} r={3} fill="#FFFFFF" fillOpacity={0.35} />
      <Path d="M-20 0A20 20 0 0 0 20 0A23 21 0 0 1 -20 0Z" fill="#1D1A35" fillOpacity={0.18} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  sky: { height: HEIGHT, alignItems: 'center' },
  words: { color: '#FFFFFF', textAlign: 'center', paddingHorizontal: space.lg },
  space: { height: HEIGHT - 80, marginTop: space.sm },
  planet: { position: 'absolute' },
  picked: { borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.28)' },
});
