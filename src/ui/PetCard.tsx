import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { stageForActiveDays, type PetStageId } from '@/core/pet/stage';

import { Card, ProgressBar } from './components';
import { useFormat } from './format';
import { useColors } from './theme';
import { space, type } from './tokens';

/**
 * Placeholder art until the Rive pet arrives in the pet phase. Each stage has
 * its own still pose, so reduced motion needs nothing special yet.
 */
const STAGE_ART: Record<PetStageId, string> = {
  seed: '🌰',
  hatchling: '🐣',
  sprout: '🌿',
  young: '🦊',
  adult: '🦉',
  sage: '🐉',
};

export function PetCard({ activeDays, doneToday }: { activeDays: number; doneToday: boolean }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const pet = stageForActiveDays(activeDays);
  const stage = t(`pet.${pet.stage}`);
  const mood = doneToday ? t('pet.moodHappy') : t('pet.moodWaiting');
  const line = pet.next
    ? t('pet.toNext', { days: f.number(pet.daysToNext), next: t(`pet.${pet.next}`) })
    : t('pet.final');

  return (
    <Card muted>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={t('pet.description', { stage, mood, days: f.number(activeDays) })}
      >
        <Text style={styles.art} importantForAccessibility="no">
          {STAGE_ART[pet.stage]}
        </Text>
        <View style={styles.text}>
          <Text style={[type.body, styles.title, { color: colors.text }]}>{t('pet.title', { stage })}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{mood}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{line}</Text>
        </View>
      </View>
      <ProgressBar value={pet.progress} label={line} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  art: { fontSize: 44 },
  text: { flex: 1, gap: 2 },
  title: { fontWeight: '600' },
});
