/**
 * Watch and phone on the health screen: turn on heart rate, HRV and sleep
 * stages from Health Connect, and screen time through Android's usage access,
 * and see what was read. Each is off until the person turns it on, and both
 * only appear on phones that have them.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Text } from 'react-native';

import { addDays } from '@/core/dates';
import { baseline, bodyState } from '@/core/signals/signals';
import { bodySignalsGranted, healthSupported, healthText, readBodySignals, requestBodySignals } from '@/health/healthConnect';
import { openPhoneUseSettings, phoneUseGranted, phoneUseSupported, readPhoneUse } from '@/phone/phoneUse';
import { useAppStore, useToday } from '@/store/hooks';
import { setSignals, useSignals } from '@/store/signals';
import { Button, Card } from '@/ui/components';
import { useDuration, useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export const signalsAvailable = healthSupported || phoneUseSupported;

export function SignalsCard() {
  const { t } = useTranslation();
  const f = useFormat();
  const duration = useDuration();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const signals = useSignals();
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

  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.signals.intro')}</Text>
      {healthSupported ? (
        heart ? (
          <>
            {row && row.restingHr > 0 ? (
              <Text style={[type.body, { color: colors.text }]}>
                {hrUsual
                  ? t('checkup.signals.heartUsual', { n: f.number(row.restingHr), usual: f.number(Math.round(hrUsual)) })
                  : t('checkup.signals.heart', { n: f.number(row.restingHr) })}
              </Text>
            ) : null}
            {row && row.hrv > 0 ? (
              <Text style={[type.body, { color: colors.text }]}>
                {hrvUsual
                  ? t('checkup.signals.hrvUsual', { n: f.number(row.hrv), usual: f.number(Math.round(hrvUsual)) })
                  : t('checkup.signals.hrv', { n: f.number(row.hrv) })}
              </Text>
            ) : null}
            {row && (row.deep > 0 || row.rem > 0) ? (
              <Text style={[type.body, { color: colors.text }]}>
                {t('checkup.signals.stages', { deep: duration(row.deep), rem: duration(row.rem) })}
              </Text>
            ) : null}
            {!row || (row.restingHr === 0 && row.hrv === 0 && row.deep === 0 && row.rem === 0) ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.signals.heartNone')}</Text>
            ) : null}
            {body.hrvRatio !== null && body.hrvRatio < 0.85 ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.signals.easyDay')}</Text>
            ) : null}
          </>
        ) : (
          <>
            <Button label={t('checkup.signals.heartOn', { store: t(`${healthText}.title`) })} onPress={() => void turnOnHeart()} />
            {note ? <Text style={[type.caption, { color: colors.textMuted }]}>{t(`${healthText}.denied`)}</Text> : null}
          </>
        )
      ) : null}
      {phoneUseSupported ? (
        phone ? (
          row && row.screen > 0 ? (
            <Text style={[type.body, { color: colors.text }]}>
              {t('checkup.signals.phone', {
                time: duration(row.screen),
                count: row.unlocks,
                n: f.number(row.unlocks),
              })}
              {row.late > 0 ? ` ${t('checkup.signals.late', { time: duration(row.late) })}` : ''}
            </Text>
          ) : (
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.signals.phoneNone')}</Text>
          )
        ) : (
          <>
            <Button kind="quiet" label={t('checkup.signals.phoneOn')} onPress={() => openPhoneUseSettings()} />
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('checkup.signals.phoneHint')}</Text>
          </>
        )
      ) : null}
    </Card>
  );
}
