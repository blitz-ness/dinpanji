import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useToday } from '@/store/hooks';
import { useVitals } from '@/store/vitals';

import { useFormat } from '../format';
import { Emblem } from '../icons/Emblem';
import { Circle, Ellipse, Path, Rect, Svg } from '../pet/svg';
import { radius, space, tints, type, world } from '../tokens';
import { HIDDEN } from './healthArt';

const PLATE = ['🥦', '🥕', '🍎', '🍌', '🥬'];
/** The middle of the 2 to 2.5 litres a day. */
const WATER_ML = 2250;

/** Five handfuls laid out on a plate. */
function Plate() {
  return (
    <View style={styles.plate}>
      <Svg width={104} height={104} viewBox="0 0 104 104">
        <Circle cx={52} cy={52} r={51} fill="#FFFFFF" />
        <Circle cx={52} cy={52} r={41} fill="none" stroke="#DDEFE4" strokeWidth={3} />
      </Svg>
      {PLATE.map((emoji, i) => {
        const a = (i / PLATE.length) * 2 * Math.PI - Math.PI / 2;
        return (
          <View key={emoji} style={[styles.bite, { left: 52 + Math.cos(a) * 27 - 15, top: 52 + Math.sin(a) * 27 - 15 }]}>
            <Emblem emoji={emoji} size={30} />
          </View>
        );
      })}
    </View>
  );
}

/** A glass, as full as the day's water so far; with nothing read it shows the goal. */
function Glass({ share }: { share: number }) {
  const top = 94 - Math.max(0.06, Math.min(1, share)) * 74;
  // The glass narrows towards the bottom.
  const left = 18 + ((top - 8) / 86) * 10;
  const half = 52 - left;
  return (
    <Svg width={104} height={104} viewBox="0 0 104 104">
      <Path d={`M${left} ${top}q${half / 2} -7 ${half} 0t${half} 0L76 94a5 5 0 0 1 -5 4H33a5 5 0 0 1 -5 -4z`} fill="#9AD8FF" />
      <Path d="M18 8L28 94a5 5 0 0 0 5 4h38a5 5 0 0 0 5-4L86 8" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
      <Circle cx={46} cy={78} r={4} fill="#FFFFFF" fillOpacity={0.7} />
      <Circle cx={60} cy={64} r={3} fill="#FFFFFF" fillOpacity={0.7} />
    </Svg>
  );
}

/** One level teaspoon. */
function Spoon() {
  return (
    <Svg width={104} height={104} viewBox="0 0 104 104">
      <Path d="M50 56L92 14" stroke="#D5D3E6" strokeWidth={9} strokeLinecap="round" fill="none" />
      <Ellipse cx={34} cy={72} rx={29} ry={22} fill="#D5D3E6" rotation={-45} origin="34, 72" />
      <Ellipse cx={34} cy={72} rx={21} ry={15} fill="#FFFFFF" rotation={-45} origin="34, 72" />
      <Circle cx={66} cy={84} r={2.5} fill="#FFFFFF" />
      <Circle cx={76} cy={74} r={2} fill="#FFFFFF" />
      <Circle cx={72} cy={94} r={2} fill="#FFFFFF" />
    </Svg>
  );
}

/** Ten cubes for all you eat, one of them sugar. */
function Cubes() {
  return (
    <Svg width={104} height={104} viewBox="0 0 104 104">
      {Array.from({ length: 10 }, (_, i) => {
        const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3;
        const x = 52 - (row + 1) * 12.5 + (i - (row * (row + 1)) / 2) * 25 + 1.5;
        return <Rect key={i} x={x} y={2 + row * 25} width={22} height={22} rx={5} fill="#FFFFFF" fillOpacity={i === 0 ? 1 : 0.26} />;
      })}
    </Svg>
  );
}

function Tile({ color, art, big, text }: { color: string; art: ReactNode; big: string; text: string }) {
  return (
    <View accessible style={[styles.tile, { backgroundColor: color }]}>
      <View style={styles.art} {...HIDDEN}>
        {art}
      </View>
      <Text style={[type.heading, styles.white]}>{big}</Text>
      <Text style={[type.caption, styles.white]}>{text}</Text>
    </View>
  );
}

/** Four things worth knowing about food, each as a picture. */
export function Food() {
  const { t } = useTranslation();
  const f = useFormat();
  const today = useToday();
  const water = useVitals().find((v) => v.day === today)?.water ?? 0;
  return (
    <View style={styles.grid}>
      <Tile color={world.shade} art={<Plate />} big={t('checkup.eat.plants')} text={t('checkup.eat.plantsWhat')} />
      <Tile
        color={tints.blue}
        art={<Glass share={water > 0 ? water / WATER_ML : 1} />}
        big={t('checkup.eat.water')}
        text={water > 0 ? t('checkup.eat.waterSoFar', { n: f.number(Math.round(water / 100) / 10) }) : t('checkup.eat.waterWhat')}
      />
      <Tile color={tints.grey} art={<Spoon />} big={t('checkup.eat.salt')} text={t('checkup.eat.saltWhat')} />
      <Tile color={tints.pink} art={<Cubes />} big={t('checkup.eat.sugar')} text={t('checkup.eat.sugarWhat')} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: radius.xl, padding: space.lg, gap: 2 },
  art: { alignItems: 'center', paddingBottom: space.md },
  plate: { width: 104, height: 104 },
  bite: { position: 'absolute' },
  white: { color: '#FFFFFF' },
});
