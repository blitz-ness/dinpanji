import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { checkPin, pinWait } from '@/store/appLock';

import { useFormat } from '../format';

/** Checks typed PINs and words what went wrong, with the wait counting down. */
export function usePinCheck(onOk: () => void, onMissing: () => void) {
  const { t } = useTranslation();
  const f = useFormat();
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = Math.max(0, until - now);

  const wait = useCallback((ms: number) => {
    setNow(Date.now());
    setUntil(Date.now() + ms);
  }, []);
  // A wait goes on after the app was closed.
  useEffect(() => void pinWait().then((ms) => ms > 0 && wait(ms)), [wait]);
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const check = async (pin: string) => {
    setBusy(true);
    setWrong(false);
    try {
      const answer = await checkPin(pin);
      if (answer.result === 'ok') onOk();
      else if (answer.result === 'missing') onMissing();
      else if (answer.result === 'wait') wait(answer.ms);
      else setWrong(true);
    } catch {
      setWrong(true);
    }
    setBusy(false);
  };

  const seconds = Math.ceil(left / 1000);
  const minutes = Math.ceil(seconds / 60);
  return {
    check,
    disabled: busy || waiting,
    error: wrong || waiting,
    note: waiting
      ? seconds <= 60
        ? t('lock.waitSeconds', { count: seconds, n: f.number(seconds) })
        : t('lock.waitMinutes', { count: minutes, n: f.number(minutes) })
      : wrong
        ? t('lock.wrong')
        : undefined,
  };
}
