import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { VO2 } from '@/core/body/body';
import { routineMinutes } from '@/core/calm/routines';
import { latestVital } from '@/core/health/vitals';
import { setFitness } from '@/store/actions';
import { useAppStore, useFitness } from '@/store/hooks';
import { useVitals } from '@/store/vitals';

import { Button, Card, MenuRow, ProgressBar, SectionTitle, Stepper } from '../components';
import { useDuration, useFormat } from '../format';
import { OneLineNote } from '../OneLineNote';

/** Training for the last decades of life (Outlive): what it is for, a fitness goal, and the two things that keep it up. */
export function Later() {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const store = useAppStore();
  const { goal, own } = useFitness();
  // A reading from a watch wins over the one typed in.
  const read = latestVital(useVitals(), 'vo2max');
  const now = read || own;
  return (
    <>
      <SectionTitle info={t('later.info')}>{t('later.title')}</SectionTitle>
      <OneLineNote kind="later" />
      <Card>
        <SectionTitle inCard info={t('later.vo2Info')}>
          {t('later.vo2')}
        </SectionTitle>
        {goal > 0 ? (
          <>
            {now > 0 ? <ProgressBar value={now / goal} label={t('later.vo2Bar', { now: f.number(now), goal: f.number(goal) })} /> : null}
            <Stepper
              label={t(read ? 'later.vo2Read' : 'later.vo2Now')}
              value={now || VO2.start}
              min={read || VO2.min}
              max={read || VO2.max}
              onChange={(n) => setFitness(store, 'own', n)}
              format={(n) => (now > 0 ? f.number(n) : '?')}
            />
            <Stepper
              label={t('later.vo2Goal')}
              value={goal}
              min={VO2.min}
              max={VO2.max}
              onChange={(n) => setFitness(store, 'goal', n)}
              format={f.number}
            />
          </>
        ) : (
          <Button label={t('later.vo2Set')} onPress={() => setFitness(store, 'goal', now > 0 ? now * 1.1 : VO2.start)} />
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
