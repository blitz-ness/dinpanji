import { router } from 'expo-router';
import { lazy, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { logFor } from '@/core/habits/log';
import { AreaStrings } from '@/i18n/AreaStrings';
import { strength } from '@/core/habits/strength';
import { useDayLogOn, useDayLogs, useHabits, useLogs, useToday } from '@/store/hooks';
import { Button, Card, Chevron, ProgressBar, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { minTouchTarget, space, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';
import { PetSays } from '@/ui/pet/PetSays';

const PatternsCard = lazy(() => import('@/ui/PatternsCard').then((m) => ({ default: m.PatternsCard })));

/** Under the Trends chart: patterns, how strong each habit is and archived habits. */
export function ProgressBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const habits = useHabits();
  const logs = useLogs();
  const today = useToday();
  const dayLogOn = useDayLogOn();
  const hasDayLogs = useDayLogs().length > 0;

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const strengths = useMemo(
    () => active.map((h) => ({ habit: h, score: strength(h, logFor(logs, h.id), today) })).sort((a, b) => b.score - a.score),
    [active, logs, today],
  );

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

      {strengths.length > 0 ? <SectionTitle>{t('statsBody.strengths')}</SectionTitle> : null}
      {strengths.length > 0 ? (
        <Card>
          {strengths.map(({ habit, score }) => (
            <Pressable
              key={habit.id}
              accessibilityRole="button"
              accessibilityLabel={t('statsBody.strengthRow', { name: habit.name, percent: f.percent(score) })}
              onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
              style={styles.strengthRow}
            >
              <View style={styles.strengthText}>
                <EmblemText emoji={habit.emoji} style={[type.bodyStrong, { color: colors.text }]} lines={1}>
                  {habit.name}
                </EmblemText>
                <View style={styles.strengthEnd}>
                  <Text style={[type.bodyStrong, { color: colors.textMuted }]}>{f.percent(score)}</Text>
                  <Chevron color={colors.textMuted} />
                </View>
              </View>
              <ProgressBar value={score} label={habit.name} />
            </Pressable>
          ))}
        </Card>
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
  strengthEnd: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  grow: { flex: 1 },
  strengthRow: { gap: space.xs, paddingVertical: space.xs, minHeight: minTouchTarget },
  strengthText: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  archivedRow: { minHeight: minTouchTarget, justifyContent: 'center' },
});
