import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, Text } from 'react-native';

import { VO2 } from '@/core/body/body';
import { routineMinutes } from '@/core/calm/routines';
import { latestVital } from '@/core/health/vitals';
import { setVo2Goal } from '@/store/actions';
import { useAppStore, useVo2Goal } from '@/store/hooks';
import { useVitals } from '@/store/vitals';

import { Button, Card, MenuRow, ProgressBar, SectionTitle, Stepper } from '../components';
import { useDuration, useFormat } from '../format';
import { OneLineNote } from '../OneLineNote';
import { useColors } from '../theme';
import { type } from '../tokens';

/** Training for the last decades of life (Outlive): what it is for, a fitness goal, and the two things that keep it up. */
export function Later() {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const store = useAppStore();
  const colors = useColors();
  const goal = useVo2Goal();
  const now = latestVital(useVitals(), 'vo2max');
  return (
    <>
      <SectionTitle info={t('later.info')}>{t('later.title')}</SectionTitle>
      <OneLineNote kind="later" />
      <Card>
        <SectionTitle inCard info={t('later.vo2Info')}>
          {t('later.vo2')}
        </SectionTitle>
        {now > 0 ? (
          <Text style={[type.bodyStrong, { color: colors.text }]}>{t('later.vo2Read', { n: f.number(now) })}</Text>
        ) : Platform.OS === 'android' ? (
          <MenuRow title={t('later.vo2Get')} detail={t('later.vo2GetHint')} onPress={() => router.push('/health')} />
        ) : (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('later.vo2None')}</Text>
        )}
        {goal > 0 ? (
          <>
            {now > 0 ? <ProgressBar value={now / goal} label={t('later.vo2Bar', { now: f.number(now), goal: f.number(goal) })} /> : null}
            <Stepper
              label={t('later.vo2Goal')}
              value={goal}
              min={VO2.min}
              max={VO2.max}
              onChange={(n) => setVo2Goal(store, n)}
              format={f.number}
            />
          </>
        ) : (
          <Button label={t('later.vo2Set')} onPress={() => setVo2Goal(store, now > 0 ? now * 1.1 : VO2.start)} />
        )}
      </Card>
      <Card>
        {(['intervals', 'balance'] as const).map((r) => (
          <MenuRow
            key={r}
            title={`${t(`calm.routine.${r}.name`)} · ${duration(routineMinutes(r))}`}
            detail={t(`calm.routine.${r}.about`)}
            onPress={() => router.push({ pathname: '/stretch', params: { routine: r } })}
          />
        ))}
      </Card>
    </>
  );
}
