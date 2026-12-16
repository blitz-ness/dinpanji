import { router } from 'expo-router';
import { lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { useDayLogOn, useDayLogs, useHabits, useToday } from '@/store/hooks';
import { Button, Card, SectionTitle } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { minTouchTarget, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';
import { PetSays } from '@/ui/pet/PetSays';

const PatternsCard = lazy(() => import('@/ui/PatternsCard').then((m) => ({ default: m.PatternsCard })));

/** Under the Trends chart: how the days go and archived habits. */
export function ProgressBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const habits = useHabits();
  const today = useToday();
  const dayLogOn = useDayLogOn();
  const hasDayLogs = useDayLogs().length > 0;

  const archived = habits.filter((h) => h.archived);
  return (
    <>
      {habits.length === 0 ? (
        <Card>
          <PetSays text={t('statsBody.emptyBody')} />
          <Button kind="primary" label={t('statsBody.start')} onPress={() => router.push('/habit/new')} />
        </Card>
      ) : null}

      {dayLogOn || hasDayLogs ? (
        <>
          <SectionTitle>{t('statsBody.patterns')}</SectionTitle>
          <AreaStrings>
            <PatternsCard today={today} />
          </AreaStrings>
        </>
      ) : null}

      {archived.length > 0 ? (
        <>
          <SectionTitle>{t('statsBody.archived')}</SectionTitle>
          <Card>
            {archived.map((habit) => (
              <Pressable
                key={habit.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
                style={styles.archivedRow}
              >
                <EmblemText emoji={habit.emoji} style={[type.body, { color: colors.text }]}>
                  {habit.name}
                </EmblemText>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  archivedRow: { minHeight: minTouchTarget, justifyContent: 'center' },
});
