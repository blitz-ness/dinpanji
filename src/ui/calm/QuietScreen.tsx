/** Quiet time: do nothing, be guided through a meditation, or let the stress of the day out. See core/calm/sits.ts. */
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { isSit, SIT_KEYS, sitAt, SITS, type Sit } from '@/core/calm/sits';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addMove } from '@/store/actions';
import { useAppStore, useToday } from '@/store/hooks';

import { Button, Card, Chips, Choice, MenuRow, Screen } from '../components';
import { useDuration } from '../format';
import { celebrate, tick } from '../motion';
import { ProgressRing } from '../ProgressRing';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const FRAME_MS = 500;

/** One sit, from its first second to its last. Calls `onEnd` once, with the minutes sat. */
function Sitting({ sit, minutes, onEnd }: { sit: Sit; minutes: number; onEnd: (minutes: number) => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  useKeepAwake();
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const line = useRef('');
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    const id = setInterval(() => {
      const at = Date.now();
      const status = sitAt(sit, minutes, at - startedAt);
      if (status.finished) {
        clearInterval(id);
        end.current(minutes);
        return;
      }
      // The buzz says there is something new to read, so the eyes can rest in between.
      if (status.line !== line.current) {
        line.current = status.line;
        tick();
      }
      setNow(at);
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [sit, minutes, startedAt]);

  const status = sitAt(sit, minutes, now - startedAt);
  return (
    <View style={styles.stage}>
      {status.line ? (
        <>
          <ProgressRing size={150} stroke={8} value={status.progress} />
          <Text accessibilityLiveRegion="polite" style={[type.heading, styles.line, { color: colors.text }]}>
            {t(`quiet.line.${status.line}`)}
          </Text>
        </>
      ) : (
        <Text style={[type.title, styles.line, styles.empty, { color: colors.textMuted }]}>{t('quiet.empty')}</Text>
      )}
      <Button kind="quiet" label={t('calm.stop')} onPress={() => onEnd(Math.floor((Date.now() - startedAt) / 60_000))} />
    </View>
  );
}

function QuietBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const store = useAppStore();
  const today = useToday();
  const params = useLocalSearchParams<{ sit?: string }>();
  const [sit, setSit] = useState<Sit>(isSit(params.sit) ? params.sit : 'nothing');
  const [picked, setPicked] = useState(5);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState<{ sit: Sit; minutes: number } | null>(null);
  const lengths: readonly number[] = SITS[sit].minutes;
  const minutes = lengths.includes(picked) ? picked : (lengths[0] ?? 5);

  const finish = (sat: number) => {
    setRunning(false);
    if (sat < 1) return;
    addMove(store, today, 'quiet', sat, Date.now());
    celebrate({ kind: 'done', emoji: '🌿', name: t(`quiet.${sit}.name`) });
    setDone({ sit, minutes: sat });
  };

  if (running)
    return (
      <Screen back title={t(`quiet.${sit}.name`)}>
        <Sitting sit={sit} minutes={minutes} onEnd={finish} />
      </Screen>
    );

  return (
    <Screen
      back
      title={t('quiet.title')}
      scene="breathe"
      say={done ? t('quiet.done', { time: duration(done.minutes) }) : t('quiet.say')}
      info={t('quiet.intro')}
    >
      {done?.sit === 'unwind' ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>{t('quiet.more')}</Text>
          <MenuRow title={t('quiet.walk')} onPress={() => router.push('/body')} />
          <MenuRow title={t('quiet.talk')} onPress={() => router.push('/people')} />
          <MenuRow title={t('quiet.write')} onPress={() => router.push({ pathname: '/reflect', params: { section: 'pages' } })} />
        </Card>
      ) : null}
      <Card>
        <Chips
          radio
          info={t(`quiet.${sit}.about`)}
          label={t('quiet.which')}
          options={SIT_KEYS.map((k) => ({ value: k, label: t(`quiet.${k}.name`) }))}
          selected={[sit]}
          onToggle={setSit}
        />
        <Choice<number>
          label={t('body.breath.length')}
          options={lengths.map((n) => ({ value: n, label: duration(n) }))}
          value={minutes}
          onChange={setPicked}
        />
        <Button
          kind="primary"
          label={t('body.breath.start')}
          onPress={() => {
            setDone(null);
            setRunning(true);
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: space.xl, paddingVertical: space.xl },
  line: { textAlign: 'center', maxWidth: 320, minHeight: 120 },
  empty: { paddingTop: 120, minHeight: 260 },
});

export function QuietScreen() {
  return (
    <AreaStrings>
      <QuietBody />
    </AreaStrings>
  );
}
