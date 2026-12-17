import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { passageFor } from '@/core/reflect/reflect';
import { useToday } from '@/store/hooks';

import { Card, MenuRow, SectionTitle } from '../components';
import { OneLineNote, useOneLine } from '../OneLineNote';
import { useColors } from '../theme';
import { type } from '../tokens';

/** A few quiet minutes before the day: something to read, who you are becoming, and the day pictured once. */
export function Morning() {
  const { t } = useTranslation();
  const colors = useColors();
  const passage = passageFor(useToday());
  return (
    <>
      <Card>
        <Text accessibilityRole="header" style={[type.heading, { color: colors.text }]}>
          {t(`passage.${passage}.title`)}
        </Text>
        <Text style={[type.body, { color: colors.text }]}>{t(`passage.${passage}.text`)}</Text>
      </Card>
      <SectionTitle info={t('iam.info')}>{t('iam.title')}</SectionTitle>
      <OneLineNote kind="iam" />
      <Card>
        <MenuRow
          title={t('quiet.picture.name')}
          detail={t('iam.picture')}
          onPress={() => router.push({ pathname: '/quiet', params: { sit: 'picture' } })}
        />
      </Card>
    </>
  );
}

/** Who you are becoming, above the steps of a routine. */
export function IamLine() {
  const { t } = useTranslation();
  const colors = useColors();
  const iam = useOneLine('iam');
  if (!iam) return null;
  return (
    <View>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('iam.label')}</Text>
      <Text style={[type.heading, { color: colors.text }]}>{iam}</Text>
    </View>
  );
}
