/** One place in the pet's world: its sky, its ground, the things that belong there and the pet. */
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PetAct } from '@/core/pet/acts';
import { usePet, usePetSettings } from '@/store/hooks';

import { Emblem } from '../icons/Emblem';
import { Pet } from '../pet/Pet';
import { Ellipse, Path, Svg } from '../pet/svg';
import { maxContentWidth, radius, space, type, world } from '../tokens';
import { useColors } from '../theme';
import { placeSky, SCENE_HEIGHT, type Place } from './places';
import { Sheet } from './Sheet';
import { SkyBack } from './SkyBack';

const THINGS: Record<Place, [string, string, string]> = {
  money: ['💳', '💰', '🧾'],
  reading: ['📚', '☕', '📖'],
  attention: ['💡', '📵', '🎯'],
  body: ['🏃', '💪', '🚲'],
  plan: ['📅', '📝', '🎯'],
  reflect: ['🕯️', '🌙', '📓'],
  balance: ['🏡', '💼', '🌳'],
  stretch: ['🧘', '🌸', '🌅'],
  breathe: ['🌬️', '🌿', '🧘'],
  energy: ['☀️', '🔋', '☕'],
  daylog: ['🌸', '☀️', '📓'],
  compass: ['🧭', '⛰️', '⭐'],
  people: ['🤝', '💬', '🎁'],
  review: ['🏆', '📅', '🌳'],
  pause: ['🛏️', '🌳', '🍵'],
  focus: ['⏳', '🎧', '💡'],
  health: ['❤️', '🍎', '😴'],
  profile: ['🎨', '🌱', '🎸'],
  welcome: ['🌱', '🎁', '🌸'],
  habit: ['🌱', '🌳', '⭐'],
};

/** What the pet does in each place, the first of them as you arrive. */
const DOES: Record<Place, readonly PetAct[]> = {
  money: ['think', 'nod'],
  reading: ['read', 'think'],
  attention: ['look', 'think'],
  body: ['jog', 'hop', 'stretch'],
  plan: ['think', 'nod'],
  reflect: ['think', 'inhale'],
  balance: ['stretch', 'wave'],
  stretch: ['stretch', 'inhale'],
  breathe: ['inhale'],
  energy: ['hop', 'stretch'],
  daylog: ['wave', 'think'],
  compass: ['look', 'think'],
  people: ['wave', 'hug'],
  review: ['clap', 'think'],
  pause: ['stretch', 'yawn'],
  focus: ['nod', 'look'],
  health: ['jog', 'stretch'],
  profile: ['twirl', 'wave'],
  welcome: ['wave', 'hop'],
  habit: ['hop', 'clap'],
};

/** Where the things stand, as a share of the width, with how far up the rise the ground is there. */
const STANDS = [
  { left: '7%', bottom: 26, size: 52 },
  { left: '76%', bottom: 26, size: 58 },
  { left: '61%', bottom: 40, size: 34 },
] as const;
const PET = 116;

export default function Scene({ place, say }: { place: Place; say?: string }) {
  const colors = useColors();
  const pet = usePet();
  const settings = usePetSettings();
  const width = Math.min(useWindowDimensions().width, maxContentWidth);
  return (
    <View style={styles.scene}>
      <SkyBack sky={placeSky[place]} orb={!say} />
      <View style={styles.ground} pointerEvents="none">
        <Svg width="100%" height={70} preserveAspectRatio="none" viewBox="0 0 100 70">
          <Path d="M0 34Q50 -10 100 34V70H0Z" fill={world.ground} />
          <Ellipse cx={22} cy={46} rx={9} ry={7} fill={world.patch} />
          <Ellipse cx={58} cy={34} rx={12} ry={7} fill={world.patch} />
          <Ellipse cx={86} cy={52} rx={8} ry={8} fill={world.patch} />
        </Svg>
      </View>
      <View style={[styles.stage, { width }]}>
        {THINGS[place].map((emoji, i) => (
          <View key={emoji} style={[styles.thing, { left: STANDS[i]!.left, bottom: STANDS[i]!.bottom }]}>
            <Emblem emoji={emoji} size={STANDS[i]!.size} />
          </View>
        ))}
        {settings.hidden ? null : (
          <View style={styles.pet}>
            <Pet
              stage={pet.stage}
              mood="happy"
              color={settings.color}
              traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
              size={PET}
              does={DOES[place]}
            />
          </View>
        )}
        {say ? (
          <View style={[styles.bubble, { backgroundColor: colors.surface }]}>
            <Text style={[type.label, { color: colors.text }]}>{say}</Text>
          </View>
        ) : null}
      </View>
      <Sheet />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { height: SCENE_HEIGHT, overflow: 'hidden', alignItems: 'center' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  stage: { flex: 1 },
  thing: { position: 'absolute' },
  pet: { position: 'absolute', left: '26%', bottom: 26 },
  bubble: {
    position: 'absolute',
    // Beside the pet's head, over the things on the right.
    bottom: 92,
    left: '49%',
    right: '4%',
    alignItems: 'flex-start',
    borderRadius: radius.lg,
    borderBottomLeftRadius: 4,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
});
