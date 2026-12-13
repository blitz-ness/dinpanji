import { lazy, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { OFFLINE, triggerCounts } from '@/core/attention/attention';
import { addDays } from '@/core/dates';
import { AreaStrings } from '@/i18n/AreaStrings';
import { removeDistraction, setOffline } from '@/store/actions';
import { useAppStore, useDistractions, useToday } from '@/store/hooks';
import { Intention, OfflineNow, PullForm, useAttentionDay } from '@/ui/attention/AttentionParts';
import { Button, Card, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useClock, useDuration, useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

// Loaded on demand with the other book notes; see ui/books.
const ResetSection = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetSection })));

function AttentionScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const clock = useClock();
  const duration = useDuration();
  const day = useAttentionDay(today);
  const distractions = useDistractions();
  const from = addDays(today, -29);
  const recent = useMemo(() => distractions.filter((d) => d.day >= from && d.day <= today).reverse(), [distractions, from, today]);
  const counts = useMemo(() => triggerCounts(distractions, today), [distractions, today]);
  const hasOffline = day !== undefined && day.offlineStart >= 0;

  return (
    <Screen back title={t('attention.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('attention.intro')}</Text>

      <Card>
        <Intention today={today} day={day} always />
      </Card>

      <SectionTitle>{t('attention.offline')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('attention.offlineHint')}</Text>
        <OfflineNow day={day} />
        {hasOffline ? (
          <>
            <Stepper
              label={t('attention.offlineStart')}
              value={day.offlineStart}
              onChange={(v) => setOffline(store, today, v, day.offlineMinutes)}
              min={0}
              max={24 * 60 - 15}
              step={15}
              format={clock}
            />
            <Stepper
              label={t('attention.offlineLength')}
              value={day.offlineMinutes}
              onChange={(v) => setOffline(store, today, day.offlineStart, v)}
              min={OFFLINE.minMinutes}
              max={OFFLINE.maxMinutes}
              step={OFFLINE.step}
              format={duration}
            />
            <Button kind="quiet" label={t('attention.offlineClear')} onPress={() => setOffline(store, today, -1, day.offlineMinutes)} />
          </>
        ) : (
          <Button
            label={t('attention.offlineSet')}
            onPress={() => setOffline(store, today, OFFLINE.defaultStart, OFFLINE.defaultMinutes)}
          />
        )}
      </Card>

      <SectionTitle>{t('reset.title')}</SectionTitle>
      <Suspense fallback={null}>
        <ResetSection />
      </Suspense>

      <SectionTitle>{t('attention.pulledTitle')}</SectionTitle>
      <Card>
        <PullForm today={today} />
      </Card>

      <SectionTitle>{t('attention.recent')}</SectionTitle>
      <Card>
        {counts.length > 0 ? (
          <Text style={[type.body, { color: colors.text }]}>
            {t('attention.most', {
              list: counts
                .slice(0, 3)
                .map((c) => `${t(`attention.trigger.${c.trigger}`)} (${f.number(c.count)})`)
                .join(', '),
            })}
          </Text>
        ) : (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('attention.none')}</Text>
        )}
        {recent.slice(0, 20).map((d) => (
          <View key={d.id} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>
              {`${f.shortDate(d.day)} · ${t(`attention.trigger.${d.trigger}`)}${d.text ? ` · ${d.text}` : ''}`}
            </Text>
            <Button kind="quiet" label={t('common.remove')} onPress={() => removeDistraction(store, d.id)} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});

export default function AttentionScreen() {
  return (
    <AreaStrings>
      <AttentionScreenBody />
    </AreaStrings>
  );
}
