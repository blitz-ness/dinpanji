import { lazy, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { OFFLINE, triggerCounts } from '@/core/attention/attention';
import { addDays } from '@/core/dates';
import { AreaStrings } from '@/i18n/AreaStrings';
import { removeDistraction, setOffline } from '@/store/actions';
import { useAppStore, useDistractions, useToday } from '@/store/hooks';
import { workAppsSupported } from '@/work/workApps';
import { AppLimits } from './AppLimits';
import { Intention, OfflineNow, PullForm, useAttentionDay } from './AttentionParts';
import { Button, Card, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { TimePick } from '@/ui/time/TimePick';

// Loaded on demand with the other book notes; see ui/books.
const ResetSection = lazy(() => import('@/ui/books').then((m) => ({ default: m.ResetSection })));

function AttentionScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const day = useAttentionDay(today);
  const distractions = useDistractions();
  const from = addDays(today, -29);
  const recent = useMemo(() => distractions.filter((d) => d.day >= from && d.day <= today).reverse(), [distractions, from, today]);
  const counts = useMemo(() => triggerCounts(distractions, today), [distractions, today]);
  const hasOffline = day !== undefined && day.offlineStart >= 0;

  return (
    <Screen back title={t('attention.title')} scene="attention" say={t('scene.attention')} info={t('attention.intro')}>
      <Card>
        <Intention today={today} day={day} always />
      </Card>

      {workAppsSupported ? (
        <>
          <SectionTitle info={t('appLimits.info')}>{t('appLimits.title')}</SectionTitle>
          <AppLimits />
        </>
      ) : null}

      <SectionTitle info={t('attention.offlineHint')}>{t('attention.offline')}</SectionTitle>
      <Card>
        <OfflineNow day={day} />
        {hasOffline ? (
          <>
            <TimePick
              clock
              label={t('attention.offlineStart')}
              value={day.offlineStart}
              onChange={(v) => setOffline(store, today, v, day.offlineMinutes)}
              quick={[19 * 60, 20 * 60, 21 * 60, 22 * 60]}
              min={0}
              max={24 * 60 - 1}
            />
            <TimePick
              label={t('attention.offlineLength')}
              value={day.offlineMinutes}
              onChange={(v) => setOffline(store, today, day.offlineStart, v)}
              quick={[30, 60, 90, 120]}
              min={OFFLINE.minMinutes}
              max={OFFLINE.maxMinutes}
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

      <SectionTitle info={t('reset.intro')}>{t('reset.title')}</SectionTitle>
      <Suspense fallback={null}>
        <ResetSection />
      </Suspense>

      <SectionTitle info={t('attention.pulledHint')}>{t('attention.pulledTitle')}</SectionTitle>
      <Card>
        <PullForm today={today} />
      </Card>

      {recent.length > 0 ? (
        <>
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
            ) : null}
            {recent.slice(0, 20).map((d) => (
              <View key={d.id} style={styles.row}>
                <Text style={[type.body, styles.grow, { color: colors.text }]}>
                  {`${f.shortDate(d.day)} · ${t(`attention.trigger.${d.trigger}`)}${d.text ? ` · ${d.text}` : ''}`}
                </Text>
                <Button kind="quiet" label={t('common.remove')} onPress={() => removeDistraction(store, d.id)} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});

export function AttentionScreen() {
  return (
    <AreaStrings>
      <AttentionScreenBody />
    </AreaStrings>
  );
}
