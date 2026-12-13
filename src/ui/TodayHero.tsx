import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { greetingKey } from '@/core/greeting';
import type { PetState } from '@/core/pet';
import type { PetSettings } from '@/store/hooks';

import { useFormat } from './format';
import { PetArt } from './pet/PetArt';
import { Circle, Svg } from './pet/svg';
import { usePetText } from './pet/usePetText';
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
  const r = (RING - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const summary = due === 0 ? null : done >= due ? t('today.allDone') : t('today.summary', { done: f.number(done), total: f.number(due) });

  const ring = (
    <View style={styles.ring}>
      <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
        <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={colors.surfaceMuted} strokeWidth={STROKE} fill="none" />
        {share > 0 ? (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
            rotation={-90}
            origin={`${RING / 2}, ${RING / 2}`}
            fill="none"
          />
        ) : null}
      </Svg>
      <View style={styles.center} pointerEvents="none">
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
      </View>
    </View>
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
  ring: { width: RING, height: RING },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  summary: { fontWeight: '600', marginTop: space.xs },
});
