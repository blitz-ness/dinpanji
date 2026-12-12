import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PetState } from '@/core/pet';
import type { PetSettings } from '@/store/hooks';

import { ProgressBar } from './components';
import { PetArt } from './pet/PetArt';
import { usePetText } from './pet/usePetText';
import { useColors } from './theme';
import { radius, space, type } from './tokens';

/** The pet on the Today screen. Tapping it opens the pet's own screen. */
export function PetCard({ pet, settings, celebrate }: { pet: PetState; settings: PetSettings; celebrate: number }) {
  const colors = useColors();
  const text = usePetText(pet, settings.name);
  const traits = [pet.trait, pet.secondTrait].filter((x) => x !== null);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text.description}
      accessibilityHint={text.next}
      onPress={() => router.push('/pet')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.row}>
        <PetArt stage={pet.stage} mood={pet.mood} color={settings.color} traits={traits} size={96} celebrate={celebrate} />
        <View style={styles.text}>
          <Text style={[type.body, styles.title, { color: colors.text }]}>
            {text.displayName} · {text.stage}
          </Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{text.mood}</Text>
        </View>
      </View>
      <ProgressBar value={pet.progress} label={text.next} />
      <Text style={[type.caption, { color: colors.textMuted }]}>{text.next}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: 2 },
  title: { fontWeight: '600' },
});
