import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { usePetSettings } from '@/store/hooks';

import { Button } from '../components';
import { useDuration } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { useSetRest, type BodyWeek } from './useBody';

/**
 * The weekly strain check and the rest day: a heavy jump or short sleep
 * suggests rest, and a planned rest keeps streaks and the pet safe.
 */
export function RestNote({ week, today, always = false }: { week: BodyWeek; today: DayKey; always?: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const pet = usePetSettings();
  const setRest = useSetRest();
  const tomorrow = addDays(today, 1);

  if (week.restToday) {
    return (
      <View style={styles.box}>
        <Text style={[type.body, { color: colors.accent }]}>{t('body.restingToday', { pet: pet.name })}</Text>
        <Button kind="quiet" label={t('body.undoRest')} onPress={() => setRest(today, false)} />
      </View>
    );
  }
  const suggest = week.strain.level === 'jump' || week.strain.tired;
  if (!suggest && !always && !week.restTomorrow) return null;
  return (
    <View style={styles.box}>
      {week.strain.level === 'jump' ? (
        <Text style={[type.body, { color: colors.text }]}>
          {t('body.jump', { week: duration(week.strain.week), usual: duration(week.strain.usual) })}
        </Text>
      ) : null}
      {week.strain.tired ? <Text style={[type.body, { color: colors.text }]}>{t('body.tired')}</Text> : null}
      {week.restTomorrow ? (
        <View style={styles.row}>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.restingTomorrow')}</Text>
          <Button kind="quiet" label={t('body.undoRest')} onPress={() => setRest(tomorrow, false)} />
        </View>
      ) : null}
      <View style={styles.row}>
        <Button label={t('body.restToday')} onPress={() => setRest(today, true)} />
        {!week.restTomorrow && always ? (
          <Button kind="quiet" label={t('body.restTomorrow')} onPress={() => setRest(tomorrow, true)} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
});
