/**
 * Watch, phone and computer on the health screen, each drawn as the device with its figure on the
 * screen: turn on heart rate, HRV and
 * sleep stages from Health Connect, and screen time through Android's usage
 * access, and see what was read. Each is off until the person turns it on, and
 * both only appear on phones that have them. Time at a computer comes from the
 * desktop companion through sync, so it shows everywhere.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { LONG_STRETCH_MINUTES } from '@/core/computer/computer';
import { addDays } from '@/core/dates';
import { REPO_URL } from '@/core/feedback';
import { againstUsual, week } from '@/core/health/board';
import { baseline, bodyState, HRV_LOW_RATIO } from '@/core/signals/signals';
import { bodySignalsGranted, healthSupported, healthText, readBodySignals, requestBodySignals } from '@/health/healthConnect';
import { openPhoneUseSettings, phoneUseGranted, phoneUseSupported, readPhoneUse } from '@/phone/phoneUse';
import { useAppStore, useToday } from '@/store/hooks';
import { setSignals, useComputerDays, useSignals } from '@/store/signals';
import { Card } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { Path, Svg } from '@/ui/pet/svg';
import { radius, skies, space, type, world } from '@/ui/tokens';

import { Device, HIDDEN, Key, UsualGauge, WeekBars, WeekNames } from './healthArt';

export const signalsAvailable = healthSupported || phoneUseSupported;

const GLOW = { heart: '#F0437A', phone: '#7B66F0', computer: '#1F8FB0' };
const INK = { strong: '#FFFFFF', soft: '#CFC8F5', track: 'rgba(255,255,255,0.12)' };
/** A waking day of 16 hours fills a screen to the top. */
const WAKING = 16 * 60;

/** One device with its figure on the screen. While it is off, the whole of it turns it on. */
function Spot({
  kind,
  name,
  big,
  under,
  fill = 0,
  color,
  action,
}: {
  kind: 'watch' | 'phone' | 'laptop';
  name: string;
  /** On the screen; null while the device isn't connected. */
  big: string | null;
  under: string;
  fill?: number;
  color: string;
  action?: { label: string; run: () => void };
}) {
  const art = (
    <>
      <Device kind={kind} fill={fill} color={color}>
        <Text maxFontSizeMultiplier={1.2} style={[big === null ? type.title : type.label, styles.onScreen]}>
          {big ?? '+'}
        </Text>
      </Device>
      <View>
        <Text style={[type.label, styles.middle, { color: INK.strong }]}>{name}</Text>
        {under ? <Text style={[type.caption, styles.middle, { color: INK.soft }]}>{under}</Text> : null}
      </View>
    </>
  );
  if (!action)
    return (
      <View
        accessible
        accessibilityLabel={[name, big === '–' ? '' : big, under].filter(Boolean).join('. ')}
        style={[styles.spot, kind === 'laptop' && styles.wide]}
      >
        {art}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={action.run}
      style={({ pressed }) => [styles.spot, kind === 'laptop' && styles.wide, { opacity: pressed ? 0.6 : 1 }]}
    >
      {art}
    </Pressable>
  );
}

/** A figure from the watch on a gauge with the person's usual in the middle. */
function Usual({ name, value, unit, usual, color }: { name: string; value: number; unit: string; usual: number | null; color: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  return (
    <View accessible style={styles.gauge}>
      <View style={styles.between}>
        <Text style={[type.label, styles.grow, { color: colors.text }]}>{name}</Text>
        <Text style={[type.label, { color: colors.text }]}>
          {f.number(value)} {unit}
          {usual ? (
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {'  '}
              {t('checkup.signals.board.usual', { n: f.number(Math.round(usual)) })}
            </Text>
          ) : null}
        </Text>
      </View>
      {usual ? <UsualGauge at={againstUsual(value, usual)} color={color} track={colors.surfaceMuted} notch={colors.text} /> : null}
    </View>
  );
}

export function SignalsCard() {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const signals = useSignals();
  const computers = useComputerDays();
  const [heart, setHeart] = useState<boolean | null>(null);
  const [phone, setPhone] = useState(phoneUseGranted);
  const [note, setNote] = useState(false);

  useEffect(() => {
    let live = true;
    void bodySignalsGranted().then((g) => live && setHeart(g));
    // Usage access is turned on in the phone's settings, so look again when the app comes back.
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const now = phoneUseGranted();
      setPhone(now);
      if (now) {
        const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
        void readPhoneUse(days).then((use) => setSignals(store, new Map([...use].map(([d, u]) => [d, { ...u }])), today));
      }
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [store, today]);

  const turnOnHeart = async () => {
    setNote(false);
    const ok = await requestBodySignals();
    setHeart(ok);
    if (!ok) {
      setNote(true);
      return;
    }
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    setSignals(store, await readBodySignals(days), today);
  };

  const row = signals.find((s) => s.day === today);
  const body = bodyState(signals, today);
  const hrvUsual = baseline(signals, today, 'hrv');
  const hrUsual = baseline(signals, today, 'restingHr');

  const phoneLate = row ? Math.max(0, row.phoneLate ?? row.late) : 0;
  const late = Math.max(phoneLate, row?.computerLate ?? 0);
  const names = [...new Set(computers.map((c) => c.name).filter(Boolean))].join(', ');
  const phoneWeek = week(signals, today, (s) => s.screen);
  const computerWeek = week(signals, today, (s) => s.computer);
  const usesPhone = phoneWeek.some((v) => v > 0);
  const usesComputer = computerWeek.some((v) => v > 0);
  const stages = row ? row.deep + row.rem : 0;
  const stretch = row?.computerStretch ?? 0;
  const tips = [
    body.hrvRatio !== null && body.hrvRatio < HRV_LOW_RATIO ? t('checkup.signals.easyDay') : '',
    stretch >= LONG_STRETCH_MINUTES ? t('checkup.signals.computerStretch', { time: duration(stretch) }) : '',
  ].filter(Boolean);
  const b = 'checkup.signals.board';

  return (
    <>
      <View style={[styles.night, { backgroundColor: skies.night[0] }]}>
        <View style={styles.devices}>
          {healthSupported && heart !== null ? (
            <Spot
              kind="watch"
              name={t(`${b}.watch`)}
              color={GLOW.heart}
              big={heart ? (row && row.restingHr > 0 ? f.number(row.restingHr) : '–') : null}
              fill={heart && row && row.restingHr > 0 ? 0.5 : 0}
              under={heart ? (row && row.restingHr > 0 ? 'bpm' : t(`${b}.noneYet`)) : t(`${b}.connect`)}
              action={
                heart
                  ? undefined
                  : { label: t('checkup.signals.heartOn', { store: t(`${healthText}.title`) }), run: () => void turnOnHeart() }
              }
            />
          ) : null}
          {phoneUseSupported ? (
            <Spot
              kind="phone"
              name={t(`${b}.phone`)}
              color={GLOW.phone}
              big={phone ? (row && row.screen > 0 ? duration(row.screen) : '–') : null}
              fill={phone && row ? row.screen / WAKING : 0}
              under={
                phone
                  ? row && row.screen > 0
                    ? t(`${b}.opened`, { count: row.unlocks, n: f.number(row.unlocks) })
                    : t(`${b}.noneYet`)
                  : t(`${b}.connect`)
              }
              action={phone ? undefined : { label: t('checkup.signals.phoneOn'), run: () => openPhoneUseSettings() }}
            />
          ) : null}
          <Spot
            kind="laptop"
            name={t(`${b}.computer`)}
            color={GLOW.computer}
            big={computers.length > 0 ? (row?.computer ? duration(row.computer) : '–') : null}
            fill={(row?.computer ?? 0) / WAKING}
            under={computers.length > 0 ? (row?.computer ? names : t(`${b}.noneYet`)) : t(`${b}.get`)}
            action={
              computers.length > 0
                ? undefined
                : { label: t('checkup.signals.computerGet'), run: () => void Linking.openURL(`${REPO_URL}/releases`) }
            }
          />
        </View>
        {note ? <Text style={[type.caption, styles.middle, { color: INK.soft }]}>{t(`${healthText}.denied`)}</Text> : null}
        {usesPhone || usesComputer ? (
          <View style={styles.week}>
            <Text style={[type.label, { color: INK.strong }]}>{t(`${b}.week`)}</Text>
            <WeekBars
              layers={[
                { values: phoneWeek, color: GLOW.phone },
                { values: computerWeek, color: GLOW.computer },
              ]}
              height={96}
              track={INK.track}
            />
            <WeekNames today={today} color={INK.soft} />
            {usesPhone && usesComputer ? (
              <View style={styles.keys}>
                <Key color={GLOW.phone} label={t(`${b}.phone`)} text={INK.soft} />
                <Key color={GLOW.computer} label={t(`${b}.computer`)} text={INK.soft} />
              </View>
            ) : null}
            {late > 0 ? (
              <View style={styles.late}>
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path d="M20 14.5A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10.5z" fill={world.moon} />
                </Svg>
                <Text style={[type.caption, styles.shrink, { color: INK.strong }]}>{t(`${b}.nights`, { time: duration(late) })}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {heart && row && (row.restingHr > 0 || row.hrv > 0 || stages > 0) ? (
        <Card>
          {row.restingHr > 0 ? (
            <Usual name={t(`${b}.resting`)} value={row.restingHr} unit="bpm" usual={hrUsual} color={colors.heart} />
          ) : null}
          {row.hrv > 0 ? <Usual name={t(`${b}.hrv`)} value={row.hrv} unit="ms" usual={hrvUsual} color={colors.charge} /> : null}
          {stages > 0 ? (
            <View accessible style={styles.gauge}>
              <View style={styles.sleep} {...HIDDEN}>
                <View style={{ flex: row.deep, backgroundColor: skies.night[1] }} />
                <View style={{ flex: row.rem, backgroundColor: colors.charge }} />
              </View>
              <View style={styles.between}>
                <Key color={skies.night[1]} label={`${t(`${b}.deep`)} ${duration(row.deep)}`} text={colors.text} />
                <Key color={colors.charge} label={`${t(`${b}.rem`)} ${duration(row.rem)}`} text={colors.text} />
              </View>
            </View>
          ) : null}
        </Card>
      ) : null}
      {tips.map((tip) => (
        <Card key={tip} tone="soft">
          <Text style={[type.caption, { color: colors.text }]}>{tip}</Text>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  night: { borderRadius: radius.xl, padding: space.lg, gap: space.xl },
  devices: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', gap: space.xs, paddingTop: space.sm },
  // The names line up along the bottom, with each device standing on them.
  spot: { flex: 1, alignItems: 'center', gap: space.sm },
  wide: { flex: 1.45 },
  onScreen: { color: INK.strong, textAlign: 'center' },
  middle: { textAlign: 'center' },
  week: { gap: space.sm },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  late: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.sm,
    backgroundColor: INK.track,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  gauge: { gap: space.sm },
  between: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm },
  sleep: { flexDirection: 'row', height: 24, borderRadius: radius.full, overflow: 'hidden', gap: 3 },
});
