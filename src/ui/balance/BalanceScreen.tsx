/**
 * The work-life balance screen: the weekly burnout check, a one-tap "how
 * drained?" for today, the week's work load, and past checks. The check is a
 * check-in, never a diagnosis; from a high score it points to a doctor or
 * counsellor.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  ANSWER_SCORES,
  answeredCount,
  burnoutLevel,
  CBI_ITEMS,
  checkState,
  DRAINED_LEVELS,
  emptyAnswers,
  itemScale,
  MIN_ANSWERED,
  scoreChange,
  scoredChecks,
  type CbiAnswers,
} from '@/core/balance/cbi';
import { AreaStrings } from '@/i18n/AreaStrings';
import { useAppStore, useToday } from '@/store/hooks';
import { removeCheck, saveCheck, setDrained, useBalanceOn, useBurnoutChecks, useDrained } from '@/store/work';

import { Button, Card, Chips, Screen, SectionTitle } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { ForecastCard } from './Forecast';
import { Week } from './WorkSettings';

const ANSWERS = ANSWER_SCORES.map((_, i) => i);
const DRAINED = Array.from({ length: DRAINED_LEVELS }, (_, i) => i);

function CheckForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const [answers, setAnswers] = useState<CbiAnswers>(emptyAnswers);
  const enough = answeredCount(answers) >= MIN_ANSWERED;
  const pick = (index: number, answer: number) =>
    setAnswers((prev) => prev.map((a, i) => (i === index ? (a === answer ? null : answer) : a)));

  return (
    <View style={styles.list}>
      {CBI_ITEMS.map((item, index) => {
        const scale = itemScale(item);
        return (
          <Chips
            key={item}
            label={`${index + 1}. ${t(`balance.cbi.${item}`)}`}
            options={ANSWERS.map((a) => ({ value: a, label: t(`balance.answer.${scale}.${a}`) }))}
            selected={answers[index] === null ? [] : [answers[index]!]}
            onToggle={(a) => pick(index, a)}
            radio
          />
        );
      })}
      {!enough ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.checkNeed', { count: MIN_ANSWERED })}</Text> : null}
      <View style={styles.row}>
        <Button
          label={t('balance.checkSave')}
          disabled={!enough}
          onPress={() => {
            saveCheck(store, today, answers);
            onDone();
          }}
        />
        <Button kind="quiet" label={t('balance.checkCancel')} onPress={onDone} />
      </View>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.checkSource')}</Text>
    </View>
  );
}

function CheckCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const today = useToday();
  const checks = useBurnoutChecks();
  const state = useMemo(() => checkState(checks, today), [checks, today]);
  const change = useMemo(() => scoreChange(checks, today), [checks, today]);
  const [open, setOpen] = useState(false);
  const level = state.last ? burnoutLevel(state.last.score) : null;

  return (
    <Card>
      <Text style={[type.heading, { color: colors.text }]}>{t('balance.checkTitle')}</Text>
      {state.last && level ? (
        <>
          <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.text }]}>
            {t('balance.lastScore', { score: f.number(Math.round(state.last.score)), level: t(`balance.level.${level}`) })}
          </Text>
          {change !== null ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {Math.round(change) === 0
                ? t('balance.changeSame')
                : t(change > 0 ? 'balance.changeUp' : 'balance.changeDown', { points: f.number(Math.abs(Math.round(change))) })}
            </Text>
          ) : null}
          <Text style={[type.body, { color: colors.text }]}>{t(`balance.levelNote.${level}`)}</Text>
        </>
      ) : null}
      {open ? (
        <CheckForm onDone={() => setOpen(false)} />
      ) : state.due ? (
        <>
          <Text style={[type.body, { color: colors.textMuted }]}>{t('balance.checkDue')}</Text>
          <Button label={t('balance.checkStart')} onPress={() => setOpen(true)} />
        </>
      ) : (
        <>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.nextCheck', { date: f.shortDate(state.next) })}</Text>
          {state.last?.day !== today ? <Button kind="quiet" label={t('balance.retake')} onPress={() => setOpen(true)} /> : null}
        </>
      )}
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('balance.notDiagnosis')}</Text>
    </Card>
  );
}

export function DrainedPicker() {
  const { t } = useTranslation();
  const store = useAppStore();
  const today = useToday();
  const drained = useDrained();
  const level = drained.find((d) => d.day === today)?.level;
  return (
    <Chips
      label={t('balance.drainedTitle')}
      options={DRAINED.map((d) => ({ value: d, label: t(`balance.drained.${d}`) }))}
      selected={level === undefined ? [] : [level]}
      onToggle={(d) => setDrained(store, today, d === level ? null : d)}
      radio
    />
  );
}

function History() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const store = useAppStore();
  const checks = useBurnoutChecks();
  const scored = useMemo(() => scoredChecks(checks).reverse().slice(0, 12), [checks]);
  return (
    <Card>
      {scored.length === 0 ? (
        <Text style={[type.body, { color: colors.textMuted }]}>{t('balance.historyNone')}</Text>
      ) : (
        scored.map((c) => (
          <View key={c.day} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>
              {t('balance.historyRow', {
                date: f.shortDate(c.day),
                score: f.number(Math.round(c.score)),
                level: t(`balance.level.${burnoutLevel(c.score)}`),
              })}
            </Text>
            <Button kind="quiet" label={t('common.remove')} onPress={() => removeCheck(store, c.day)} />
          </View>
        ))
      )}
    </Card>
  );
}

function BalanceScreenBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const on = useBalanceOn();
  return (
    <Screen back title={t('balance.screenTitle')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('balance.screenIntro')}</Text>
      <CheckCard />
      <ForecastCard />
      <Card>
        <DrainedPicker />
      </Card>
      {on ? <Week /> : null}
      <SectionTitle>{t('balance.historyTitle')}</SectionTitle>
      <History />
      <Button kind="quiet" label={t('balance.settings')} onPress={() => router.push('/prefs/work-life')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});

export function BalanceScreen() {
  return (
    <AreaStrings>
      <BalanceScreenBody />
    </AreaStrings>
  );
}
