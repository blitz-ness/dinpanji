/**
 * Everything Health Connect holds, drawn as charts: each figure that has a reading in the last
 * 30 days, bars for what adds up over a day and a line for what is measured. Android only; off
 * until the person turns it on.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { STEP_GOAL } from '@/core/charge/charge';
import { month, week, weekDays } from '@/core/health/board';
import { summariseVitals, VITAL_SPEC, vitalDays, type DayVitals, type VitalField, type VitalSummary } from '@/core/health/vitals';
import { backgroundGranted, healthSupported, openHealthSettings, readVitals, requestVitals, vitalsGranted } from '@/health/healthConnect';
import { useAppStore, useToday } from '@/store/hooks';
import { setVitals, useVitals } from '@/store/vitals';
import { Button, Card, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';
import { Area } from '@/ui/trends/charts';

import { HIDDEN, RangeBars, WeekBars, WeekNames } from './healthArt';

export const vitalsAvailable = healthSupported;

/** The figures of one kind, each with its own small chart, two to a row. */
const GROUPS: { color: 'done' | 'heart' | 'charge' | 'warm'; fields: VitalField[] }[] = [
  { color: 'done', fields: ['distance', 'floors', 'exercise', 'activeKcal', 'totalKcal'] },
  { color: 'heart', fields: ['spo2', 'breath', 'vo2max', 'glucose', 'temp'] },
  { color: 'warm', fields: ['foodKcal', 'water'] },
  { color: 'charge', fields: ['bodyFat'] },
];

/** A figure in the unit people say it in: kilometres and litres rather than metres and millilitres. */
function useShown(): (field: VitalField, value: number) => { n: string; unit: string } {
  const { t } = useTranslation();
  const f = useFormat();
  return (field, value) => {
    if (field === 'distance') return { n: f.number(Math.round(value / 100) / 10), unit: t('checkup.vitals.board.km') };
    if (field === 'water') return { n: f.number(Math.round(value / 100) / 10), unit: t('checkup.vitals.board.litre') };
    // The name already says steps and floors.
    return { n: f.number(value), unit: field === 'steps' || field === 'floors' ? '' : VITAL_SPEC[field].unit };
  };
}

function Figure({ value, unit, size = 'heading' }: { value: string; unit: string; size?: 'heading' | 'title' }) {
  const colors = useColors();
  return (
    <Text style={[type[size], { color: colors.text }]}>
      {value}
      {unit ? <Text style={[type.caption, { color: colors.textMuted }]}> {unit}</Text> : null}
    </Text>
  );
}

/** A dot in the chart's colour, the name, and the day when the newest reading isn't today's. */
function Title({ name, color, day, today }: { name: string; color: string; day: string; today: string }) {
  const f = useFormat();
  const colors = useColors();
  return (
    <View style={styles.title}>
      <View style={[styles.mark, { backgroundColor: color }]} />
      <Text style={[type.label, styles.grow, { color: colors.text }]}>{name}</Text>
      {day === today ? null : <Text style={[type.caption, { color: colors.textMuted }]}>{f.shortDate(day)}</Text>}
    </View>
  );
}

function Small({ s, rows, today, color }: { s: VitalSummary; rows: readonly DayVitals[]; today: string; color: string }) {
  const { t } = useTranslation();
  const colors = useColors();
  const shown = useShown()(s.field, s.latest);
  const pick = (r: DayVitals) => r[s.field];
  return (
    <View accessible style={[styles.small, { backgroundColor: colors.surface }]}>
      <Title name={t(`checkup.vitals.field.${s.field}`)} color={color} day={s.latestDay} today={today} />
      <Figure value={shown.n} unit={shown.unit} />
      {VITAL_SPEC[s.field].sum ? (
        <WeekBars layers={[{ values: week(rows, today, pick), color }]} height={44} track={colors.surfaceMuted} gap={4} />
      ) : (
        <Area values={month(rows, today, pick)} height={44} color={color} />
      )}
    </View>
  );
}

/** Top over bottom on one scale, the way a cuff reads it. */
function Pressure({ top, bottom, day, today }: { top: number; bottom: number; day: string; today: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const at = (v: number) => Math.max(0, Math.min(100, ((v - 40) / 140) * 100));
  return (
    <View accessible style={[styles.small, { backgroundColor: colors.surface }]}>
      <Title name={t('checkup.vitals.board.pressure')} color={colors.heart} day={day} today={today} />
      <Figure value={`${f.number(top)}/${f.number(bottom)}`} unit="mmHg" />
      <View style={styles.cuff} {...HIDDEN}>
        <View style={[styles.cuffTrack, { backgroundColor: colors.surfaceMuted }]} />
        <View style={[styles.cuffFill, { backgroundColor: colors.heart, left: `${at(bottom)}%`, right: `${100 - at(top)}%` }]} />
      </View>
    </View>
  );
}

/** Everything read, as charts: steps and heart rate across the page, the rest two to a row. */
function Board({ rows, today, summary }: { rows: readonly DayVitals[]; today: string; summary: readonly VitalSummary[] }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const of = (field: VitalField) => summary.find((s) => s.field === field);
  const steps = of('steps');
  const heart = of('hrAvg');
  const weight = of('weight');
  const top = of('systolic');
  const bottom = of('diastolic');
  const beats = weekDays(today).map((day) => {
    const r = rows.find((v) => v.day === day);
    const mid = r?.hrAvg ?? 0;
    return { low: r?.hrMin ?? mid, high: r?.hrMax ?? mid, mid };
  });
  const heartDay = rows.find((v) => v.day === heart?.latestDay);
  const low = heartDay?.hrMin ?? 0;
  const high = heartDay?.hrMax ?? 0;

  return (
    <>
      {steps ? (
        <Card>
          <View accessible style={styles.wide}>
            <Title name={t('checkup.vitals.field.steps')} color={colors.done} day={steps.latestDay} today={today} />
            <View style={styles.between}>
              <Figure value={f.number(steps.latest)} unit="" size="title" />
              <Text style={[type.caption, styles.side, { color: colors.textMuted }]}>
                {steps.week > 0 ? t('checkup.vitals.board.average', { n: f.number(steps.week) }) : ''}
                {'\n'}
                {t('checkup.vitals.board.goal', { n: f.number(STEP_GOAL) })}
              </Text>
            </View>
            <WeekBars
              layers={[{ values: week(rows, today, (r) => r.steps), color: colors.done }]}
              height={120}
              track={colors.surfaceMuted}
              goal={STEP_GOAL}
              goalColor={colors.control}
            />
            <WeekNames today={today} color={colors.textMuted} />
          </View>
        </Card>
      ) : null}
      {heart ? (
        <Card>
          <View accessible style={styles.wide}>
            <Title name={t('checkup.vitals.field.hrAvg')} color={colors.heart} day={heart.latestDay} today={today} />
            <View style={styles.between}>
              <Figure value={f.number(heart.latest)} unit="bpm" size="title" />
              {low > 0 && high > 0 ? (
                <Text style={[type.caption, styles.side, { color: colors.textMuted }]}>
                  {t(heart.latestDay === today ? 'checkup.vitals.board.range' : 'checkup.vitals.board.rangeOn', {
                    low: f.number(low),
                    high: f.number(high),
                    date: f.shortDate(heart.latestDay),
                  })}
                </Text>
              ) : null}
            </View>
            {beats.some((b) => b.high > 0) ? (
              <>
                <RangeBars days={beats} height={120} color={colors.heart} dot={colors.surface} />
                <WeekNames today={today} color={colors.textMuted} />
              </>
            ) : null}
          </View>
        </Card>
      ) : null}
      {weight ? (
        <Card>
          <View accessible style={styles.wide}>
            <Title name={t('checkup.vitals.field.weight')} color={colors.charge} day={weight.latestDay} today={today} />
            <Figure value={f.number(weight.latest)} unit="kg" size="title" />
            <Area values={month(rows, today, (r) => r.weight)} height={80} color={colors.charge} />
          </View>
        </Card>
      ) : null}
      <View style={styles.grid}>
        {top && bottom ? <Pressure top={top.latest} bottom={bottom.latest} day={top.latestDay} today={today} /> : null}
        {GROUPS.flatMap((g) =>
          g.fields.map((field) => {
            const s = of(field);
            return s ? <Small key={field} s={s} rows={rows} today={today} color={colors[g.color]} /> : null;
          }),
        )}
      </View>
    </>
  );
}

export function VitalsCard() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const rows = useVitals();
  const [granted, setGranted] = useState<number | null>(null);
  const [background, setBackground] = useState(false);
  const [note, setNote] = useState(false);

  useEffect(() => {
    let live = true;
    void vitalsGranted().then((n) => live && setGranted(n));
    void backgroundGranted().then((b) => live && setBackground(b));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = async () => {
    setNote(false);
    const n = await requestVitals();
    setGranted(n);
    setBackground(await backgroundGranted());
    if (n === 0) {
      setNote(true);
      return;
    }
    setVitals(store, await readVitals(vitalDays(today)), today);
  };

  if (!vitalsAvailable || granted === null) return null;
  const summary = granted > 0 ? summariseVitals(rows, today) : [];
  const info =
    granted > 0
      ? `${t('checkup.vitals.intro')}\n\n${t(background ? 'checkup.vitals.background' : 'checkup.vitals.foreground')}`
      : t('checkup.vitals.intro');
  return (
    <>
      <SectionTitle info={info}>{t('checkup.vitals.title')}</SectionTitle>
      {granted === 0 ? (
        <Card>
          <Button label={t('checkup.vitals.on')} onPress={() => void turnOn()} />
          {note ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('health.denied')}</Text> : null}
        </Card>
      ) : summary.length === 0 ? (
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.vitals.none')}</Text>
        </Card>
      ) : (
        <Board rows={rows} today={today} summary={summary} />
      )}
      {granted > 0 ? <Button kind="quiet" label={t('checkup.vitals.manage')} onPress={() => openHealthSettings()} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  wide: { gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mark: { width: 12, height: 12, borderRadius: radius.full },
  between: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md, flexWrap: 'wrap' },
  side: { textAlign: 'right', flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  small: { flexBasis: '45%', flexGrow: 1, padding: space.lg, borderRadius: radius.xl, gap: space.sm },
  cuff: { height: 44, justifyContent: 'center' },
  cuffTrack: { height: 16, borderRadius: radius.full },
  cuffFill: { position: 'absolute', height: 16, borderRadius: radius.full },
});
