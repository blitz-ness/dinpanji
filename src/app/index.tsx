import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { stageForActiveDays } from '@/core/pet/stage';
import { useColors } from '@/ui/theme';
import { minTouchTarget, radius, space, type } from '@/ui/tokens';

export default function TodayScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const pet = stageForActiveDays(0);

  const toggleLanguage = () => {
    void i18n.changeLanguage(i18n.language === 'bn' ? 'en' : 'bn');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          {t('today.title')}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={toggleLanguage}
          style={[styles.languageButton, { borderColor: colors.border }]}
        >
          <Text style={[type.caption, { color: colors.text }]}>{t('language.switch')}</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[type.body, { color: colors.textMuted }]}>{t('today.empty')}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
        <Text style={[type.body, { color: colors.text }]}>
          {t('today.petStage', { stage: t(`pet.${pet.stage}`), days: pet.daysToNext })}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.lg, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languageButton: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { padding: space.lg, borderRadius: radius.md, borderWidth: 1 },
});
