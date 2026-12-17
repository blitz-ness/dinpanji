import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card, SectionTitle } from '../components';
import { useFormat } from '../format';
import { OneLineNote, useOneLine } from '../OneLineNote';
import { useColors } from '../theme';
import { Fold } from '../today/Fold';
import { space, type } from '../tokens';

const STEPS = ['amount', 'day', 'bank', 'write'] as const;

/** How to make saving happen by itself (I Will Teach You to Be Rich). The app can't move money, so it guides and checks in. */
export function AutoSave() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const set = useOneLine('auto') !== '';
  const steps = STEPS.map((s, i) => (
    <View key={s} style={styles.row}>
      <Text style={[type.bodyStrong, { color: colors.accent }]}>{f.number(i + 1)}</Text>
      <Text style={[type.body, styles.grow, { color: colors.text }]}>{t(`auto.step.${s}`)}</Text>
    </View>
  ));
  return (
    <>
      <SectionTitle info={t('auto.info')}>{t('auto.title')}</SectionTitle>
      {set ? null : (
        <Card>
          <Fold label={t('auto.how')}>{steps}</Fold>
        </Card>
      )}
      <OneLineNote kind="auto" />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  grow: { flex: 1 },
});
