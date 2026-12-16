import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BREATH_PATTERN_KEYS, breathStep, isBreathPattern, type BreathPattern } from '@/core/body/body';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addMove } from '@/store/actions';
import { useAppStore, useToday } from '@/store/hooks';
import { Button, Card, Choice, Screen } from '@/ui/components';
import { useDuration } from '@/ui/format';
import { celebrate, tick, useReducedMotion } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

const LENGTHS = [1, 3, 5] as const;
type Length = (typeof LENGTHS)[number];
const FRAME_MS = 100;

/** How big the circle is through each phase: it grows breathing in and shrinks breathing out. */
function scaleOf(phase: string, progress: number): number {
  if (phase === 'in') return 0.6 + 0.4 * progress;
  if (phase === 'topUp') return 1 + 0.1 * progress;
  if (phase === 'out') return 1 - 0.4 * progress;
  return phase === 'hold' ? 1 : 0.6;
}

function BreatheBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const duration = useDuration();
  const reduced = useReducedMotion();
  // A quick start from Today: /breathe?pattern=sigh&minutes=1 starts at once.
  const params = useLocalSearchParams<{ pattern?: string; minutes?: string }>();
  const quickLength = LENGTHS.find((n) => String(n) === params.minutes);
  const [pattern, setPattern] = useState<BreathPattern>(isBreathPattern(params.pattern) ? params.pattern : 'sigh');
  const [length, setLength] = useState<Length>(quickLength ?? 3);
  const [startedAt, setStartedAt] = useState<number | null>(() => (quickLength ? Date.now() : null));
  const [now, setNow] = useState(() => (quickLength ? Date.now() : 0));
  const [done, setDone] = useState<number | null>(null);
  const lastPhase = useRef('');

  const total = length * 60_000;
  const elapsed = startedAt === null ? 0 : Math.min(total, now - startedAt);

  const finish = (minutes: number) => {
    setStartedAt(null);
    if (minutes >= 1) {
      addMove(store, today, 'breath', minutes, Date.now());
      celebrate({ kind: 'done', emoji: '🌬️', name: t('cheer.breathe') });
      setDone(minutes);
    }
  };

  // Refs so the timer reads the latest choices without restarting.
  const settings = useRef({ pattern, length, finish });
  useEffect(() => {
    settings.current = { pattern, length, finish };
  });

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => {
      const at = Date.now();
      const { pattern: p, length: minutes, finish: end } = settings.current;
      if (at - startedAt >= minutes * 60_000) {
        clearInterval(id);
        end(minutes);
        return;
      }
      setNow(at);
      const phase = breathStep(p, at - startedAt).phase;
      if (phase !== lastPhase.current) {
        lastPhase.current = phase;
        tick();
      }
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [startedAt]);

  const step = breathStep(pattern, elapsed);

  const start = () => {
    const at = Date.now();
    lastPhase.current = '';
    setDone(null);
    setNow(at);
    setStartedAt(at);
  };

  const running = startedAt !== null;
  const scale = running && !reduced ? scaleOf(step.phase, step.progress) : 0.8;
  const leftMinutes = Math.ceil((total - elapsed) / 60_000);

  return (
    <Screen back title={t('body.breath.title')}>
      {running ? (
        <View style={styles.stage}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLiveRegion="polite"
            accessibilityLabel={t(`body.breath.phase.${step.phase}`)}
            style={[styles.circle, { backgroundColor: colors.accent, opacity: 0.25 + 0.5 * scale, transform: [{ scale }] }]}
          />
          <Text style={[type.title, { color: colors.text }]}>{t(`body.breath.phase.${step.phase}`)}</Text>
          <Text style={[type.heading, { color: colors.textMuted }]}>{String(step.secondsLeft)}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('body.breath.left', { time: duration(leftMinutes) })}</Text>
          <Button label={t('body.breath.stop')} onPress={() => finish(Math.floor(elapsed / 60_000))} />
        </View>
      ) : (
        <Card>
          {done !== null ? (
            <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.accent }]}>
              {t('body.breath.done', { time: duration(done) })}
            </Text>
          ) : (
            <Text style={[type.body, { color: colors.textMuted }]}>{t('body.breath.intro')}</Text>
          )}
          <Choice<BreathPattern>
            label={t('body.breath.pattern')}
            options={BREATH_PATTERN_KEYS.map((p) => ({ value: p, label: t(`body.breath.${p}`) }))}
            value={pattern}
            onChange={setPattern}
          />
          <Text style={[type.caption, { color: colors.textMuted }]}>{t(`body.breath.about.${pattern}`)}</Text>
          <Choice<Length>
            label={t('body.breath.length')}
            options={LENGTHS.map((n) => ({ value: n, label: duration(n) }))}
            value={length}
            onChange={setLength}
          />
          <Button kind="primary" label={done !== null ? t('body.breath.again') : t('body.breath.start')} onPress={start} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  circle: { width: 220, height: 220, borderRadius: 110 },
});

export default function BreatheScreen() {
  return (
    <AreaStrings>
      <BreatheBody />
    </AreaStrings>
  );
}
