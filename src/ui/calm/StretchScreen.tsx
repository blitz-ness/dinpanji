/**
 * Stretch and yoga: pick a short routine, then follow it pose by pose with a
 * ring that empties as each hold runs out. Pausing stops the clock; skipping
 * jumps to the next pose. A routine of a minute or more is logged as mobility.
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { holdsOf, routineAt, routineMinutes, ROUTINE_KEYS, startOfHold, type Hold, type Routine } from '@/core/calm/routines';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addMove } from '@/store/actions';
import { useAppStore, useToday } from '@/store/hooks';

import { Button, Card, MenuRow, Screen } from '../components';
import { useDuration } from '../format';
import { celebrate, tick } from '../motion';
import { ProgressRing } from '../ProgressRing';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const FRAME_MS = 250;

/** A running routine: how much holding time had passed at the last pause, and when the clock last started. */
interface Run {
  routine: Routine;
  banked: number;
  since: number | null;
}

function elapsedOf(run: Run, now: number): number {
  return run.banked + (run.since === null ? 0 : now - run.since);
}

function StretchBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const store = useAppStore();
  const today = useToday();
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const lastIndex = useRef(-1);

  const finish = (r: Run, at: number) => {
    const minutes = Math.floor(elapsedOf(r, at) / 60_000);
    setRun(null);
    if (minutes >= 1) {
      addMove(store, today, 'mobility', minutes, at);
      celebrate({ kind: 'done', emoji: '🧘', name: t('cheer.stretch') });
    }
    setDone(minutes);
  };
  const latest = useRef({ run, finish });
  useEffect(() => {
    latest.current = { run, finish };
  });

  const running = run !== null && run.since !== null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const at = Date.now();
      const { run: r, finish: end } = latest.current;
      if (!r) return;
      const status = routineAt(r.routine, elapsedOf(r, at));
      if (status.finished) {
        clearInterval(id);
        end(r, at);
        return;
      }
      if (status.index !== lastIndex.current) {
        lastIndex.current = status.index;
        tick();
      }
      setNow(at);
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [running]);

  const holdName = (h: Hold) =>
    h.side
      ? t('calm.nextSide', { pose: t(`calm.pose.${h.pose}.name`), side: t(`calm.side.${h.side}`) })
      : t('calm.next', { pose: t(`calm.pose.${h.pose}.name`) });

  if (run) {
    const status = routineAt(run.routine, elapsedOf(run, run.since === null ? 0 : now));
    const hold = status.hold;
    const total = holdsOf(run.routine).length;
    return (
      <Screen back title={t(`calm.routine.${run.routine}.name`)}>
        <View style={styles.stage}>
          <Text style={[type.caption, { color: colors.textMuted }]}>{`${Math.min(status.index + 1, total)} / ${total}`}</Text>
          <ProgressRing size={200} stroke={10} value={1 - status.progress}>
            <Text style={[type.title, { color: colors.text }]}>{String(status.secondsLeft)}</Text>
          </ProgressRing>
          {hold ? (
            <>
              <Text accessibilityLiveRegion="polite" style={[type.heading, { color: colors.text, textAlign: 'center' }]}>
                {t(`calm.pose.${hold.pose}.name`)}
              </Text>
              {hold.side ? <Text style={[type.body, { color: colors.accent }]}>{t(`calm.side.${hold.side}`)}</Text> : null}
              <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>{t(`calm.pose.${hold.pose}.how`)}</Text>
            </>
          ) : null}
          <Text style={[type.caption, { color: colors.textMuted }]}>{status.next ? holdName(status.next) : t('calm.lastHold')}</Text>
          <View style={styles.row}>
            {run.since === null ? (
              <Button kind="primary" label={t('calm.resume')} onPress={() => setRun({ ...run, since: Date.now() })} />
            ) : (
              <Button label={t('calm.pause')} onPress={() => setRun({ ...run, banked: elapsedOf(run, Date.now()), since: null })} />
            )}
            <Button
              label={t('calm.skip')}
              onPress={() => {
                const at = Date.now();
                const into = startOfHold(run.routine, status.index + 1);
                setRun({ ...run, banked: into, since: run.since === null ? null : at });
                setNow(at);
              }}
            />
            <Button kind="quiet" label={t('calm.stop')} onPress={() => finish(run, Date.now())} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen back title={t('calm.stretchTitle')}>
      <Card>
        {done !== null && done >= 1 ? (
          <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.accent }]}>
            {t('calm.done', { time: duration(done) })}
          </Text>
        ) : (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('calm.stretchIntro')}</Text>
        )}
      </Card>
      <Card>
        {ROUTINE_KEYS.map((r) => (
          <MenuRow
            key={r}
            title={`${t(`calm.routine.${r}.name`)} · ${duration(routineMinutes(r))}`}
            detail={t(`calm.routine.${r}.about`)}
            onPress={() => {
              const at = Date.now();
              lastIndex.current = -1;
              setDone(null);
              setNow(at);
              setRun({ routine: r, banked: 0, since: at });
            }}
          />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: space.md, paddingVertical: space.lg, paddingHorizontal: space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
});

export function StretchScreen() {
  return (
    <AreaStrings>
      <StretchBody />
    </AreaStrings>
  );
}
