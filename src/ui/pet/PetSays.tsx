import { lazy, Suspense } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { usePet, usePetSettings } from '@/store/hooks';

import { useColors } from '../theme';
import { space, type } from '../tokens';

const PetArt = lazy(() => import('./PetArt').then((m) => ({ default: m.PetArt })));

const SIZE = 112;

/** An empty page's one line, with the pet beside it for company (unless it is hidden). */
export function PetSays({ text }: { text: string }) {
  const colors = useColors();
  const pet = usePet();
  const settings = usePetSettings();
  if (settings.hidden) return <Text style={[type.body, { color: colors.textMuted }]}>{text}</Text>;
  return (
    <View style={styles.box}>
      <View style={styles.pet}>
        <Suspense fallback={null}>
          <PetArt stage={pet.stage} mood={pet.mood} color={settings.color} traits={[]} size={SIZE} />
        </Suspense>
      </View>
      <Text style={[type.body, styles.text, { color: colors.textMuted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: space.sm },
  pet: { width: SIZE, height: SIZE },
  text: { textAlign: 'center' },
});
