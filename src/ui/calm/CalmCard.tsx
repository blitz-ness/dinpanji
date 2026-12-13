/**
 * Calm and focus on Today: a one-minute breathing reset that starts at once,
 * and the way to the longer breathing patterns and the stretch routines.
 */
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';

export function CalmCard() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('calm.title')}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('calm.body')}</Text>
      <Button kind="primary" label={t('body.breath.quick')} onPress={() => router.push('/breathe?pattern=sigh&minutes=1')} />
      <View style={styles.row}>
        <Button label={t('calm.breathe')} onPress={() => router.push('/breathe')} />
        <Button label={t('calm.stretch')} onPress={() => router.push('/stretch')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
