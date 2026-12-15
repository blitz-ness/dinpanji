/**
 * "What counts today?": a one-time card on Today where the person picks what
 * the Pulse hero shows and what goes into the Charge. Everything counts until
 * they save a choice. Loaded with import(), with its strings in the area files.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COUNTS, type Count } from '@/core/charge/charge';
import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';

export function CountsCard({ initial }: { initial: Count[] | null }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const [picked, setPicked] = useState<Count[]>(initial ?? [...COUNTS]);
  const toggle = (c: Count) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  return (
    <Card>
      <Text accessibilityRole="header" style={[type.bodyStrong, { color: colors.text }]}>
        {t('counts.title')}
      </Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('counts.hint')}</Text>
      <View style={styles.chips}>
        {COUNTS.map((c) => {
          const on = picked.includes(c);
          return (
            <Pressable
              key={c}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={t(`counts.${c}`)}
              onPress={() => toggle(c)}
              style={[
                styles.chip,
                on ? { backgroundColor: colors.accentSoft, borderColor: colors.accent } : { borderColor: colors.border },
              ]}
            >
              <Text style={[type.label, { color: on ? colors.accent : colors.textMuted }]}>{`${on ? '✓ ' : ''}${t(`counts.${c}`)}`}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        kind="primary"
        label={t('counts.save')}
        onPress={() => {
          store.setValue(VALUES.pulseCounts, JSON.stringify(COUNTS.filter((c) => picked.includes(c))));
          store.delValue(VALUES.pulseCountsOpen);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.full, borderWidth: 1.5 },
});
