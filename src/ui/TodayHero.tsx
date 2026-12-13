import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { greetingKey } from '@/core/greeting';
import type { PetState } from '@/core/pet';
import type { PetSettings } from '@/store/hooks';

import { useFormat } from './format';
import { PetArt } from './pet/PetArt';
import { usePetText } from './pet/usePetText';
import { ProgressRing } from './ProgressRing';
import { useColors } from './theme';
import { space, type } from './tokens';

const RING = 116;
const STROKE = 8;

/**
 * The top of Today: the pet sits inside a ring that fills as the day's habits get done,
 * so every check-in visibly feeds it. With the pet hidden, the ring shows a number instead.
 */
export function TodayHero({
  pet,
  settings,
  celebrate,
  done,
  due,
  today,
  hour,
}: {
  pet: PetState;
  settings: PetSettings;
  celebrate: number;
  done: number;
  due: number;
  today: string;
  hour: number;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const text = usePetText(pet, settings.name);
  const share = due === 0 ? 0 : Math.min(1, done / due);
  const summary = due === 0 ? null : done >= due ? t('today.allDone') : t('today.summary', { done: f.number(done), total: f.number(due) });

  const ring = (
    <ProgressRing size={RING} stroke={STROKE} value={share}>
      {settings.hidden ? (
        <Text style={[type.heading, { color: colors.text }]}>{f.number(Math.round(share * 100))}%</Text>
      ) : (
        <PetArt
          stage={pet.stage}
          mood={pet.mood}
          color={settings.color}
          traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
          size={78}
          celebrate={celebrate}
        />
      )}
    </ProgressRing>
  );

  return (
    <View style={styles.hero}>
      {settings.hidden ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={summary ?? t('today.title')}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
        >
          {ring}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.description}
          accessibilityHint={t('today.petHint')}
          onPress={() => router.push('/pet')}
          hitSlop={4}
        >
          {ring}
        </Pressable>
      )}
      <View style={styles.words}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          {t(`today.greet.${greetingKey(hour)}`)}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>{f.longDate(today)}</Text>
        {summary ? <Text style={[type.body, styles.summary, { color: colors.accent }]}>{summary}</Text> : null}
        {settings.hidden ? null : (
          <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {text.mood}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  words: { flex: 1, gap: 2 },
  summary: { fontWeight: '600', marginTop: space.xs },
});
