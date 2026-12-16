import { StyleSheet, Text, View } from 'react-native';

import { usePet, usePetSettings } from '@/store/hooks';

import { useColors } from '../theme';
import { space, type } from '../tokens';
import { Pet } from './Pet';

/** An empty page's one line, with the pet beside it for company (unless it is hidden). */
export function PetSays({ text }: { text: string }) {
  const colors = useColors();
  const pet = usePet();
  const settings = usePetSettings();
  if (settings.hidden) return <Text style={[type.body, { color: colors.textMuted }]}>{text}</Text>;
  return (
    <View style={styles.box}>
      <Pet stage={pet.stage} mood={pet.mood} color={settings.color} traits={[]} size={112} />
      <Text style={[type.body, styles.text, { color: colors.textMuted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: space.sm },
  text: { textAlign: 'center' },
});
