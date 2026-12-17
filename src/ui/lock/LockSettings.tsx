import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState } from 'react-native';

import { askBiometric, canUseBiometric, phoneHasLock, setBiometric, setPin, turnOffLock, useAppLock } from '@/store/appLock';

import { Button, Card, SectionTitle, Toggle } from '../components';
import { PinPad } from './PinPad';
import { usePinCheck } from './usePinCheck';

/** `off` and `change` ask for the PIN in use first, so an unlocked phone left on a table can't lose its lock. */
type Step = { kind: 'off' | 'change' | 'new' } | { kind: 'again'; pin: string };

/** Turns the app lock on and off, changes its PIN and adds the phone's fingerprint or face. */
export function LockSettings() {
  const { t } = useTranslation();
  const lock = useAppLock();
  const [step, setStep] = useState<Step | null>(null);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [sensor, setSensor] = useState(false);
  useEffect(() => {
    const look = () => void canUseBiometric().then(setSensor);
    look();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') look();
    });
    return () => sub.remove();
  }, []);

  const go = (next: Step | null, why?: string) => {
    setProblem(why);
    setStep(next);
  };
  /** Without the phone's own lock there would be no way back in after forgetting the PIN. */
  const turnOn = async () => {
    if ((await phoneHasLock()) === false) Alert.alert(t('lock.needPhoneTitle'), t('lock.needPhone'));
    else go({ kind: 'new' });
  };
  const leave = () => void turnOffLock().then(() => go(null));
  const known = usePinCheck(
    () => (step?.kind === 'off' ? leave() : go({ kind: 'new' })),
    // The PIN is gone from the phone's safe storage: there is nothing left to check against.
    leave,
  );

  const typed = (pin: string) => {
    if (step?.kind === 'new') go({ kind: 'again', pin });
    else if (step?.kind === 'again') {
      if (pin !== step.pin) go({ kind: 'new' }, t('lock.mismatch'));
      else
        setPin(pin).then(
          () => go(null),
          () => go({ kind: 'new' }, t('lock.failed')),
        );
    } else void known.check(pin);
  };

  const asking = step?.kind === 'off' || step?.kind === 'change';
  return (
    <>
      <SectionTitle info={t('lock.info')}>{t('lock.title')}</SectionTitle>
      <Card>
        <Toggle label={t('lock.on')} value={lock.on} onChange={(on) => (on ? void turnOn() : go({ kind: 'off' }))} />
        {step ? (
          <>
            <PinPad
              key={step.kind}
              title={t(asking ? 'lock.enter' : step.kind === 'new' ? 'lock.choose' : 'lock.again')}
              note={asking ? known.note : problem}
              error={asking ? known.error : Boolean(problem)}
              disabled={asking && known.disabled}
              onFull={typed}
            />
            <Button kind="quiet" label={t('common.cancel')} onPress={() => go(null)} />
          </>
        ) : lock.on ? (
          <>
            {sensor || lock.biometric ? (
              <Toggle
                label={t('lock.biometric')}
                value={lock.biometric}
                onChange={(on) => {
                  if (!on) setBiometric(false);
                  else void askBiometric(t('lock.biometric'), t('common.cancel')).then((yes) => yes && setBiometric(true));
                }}
              />
            ) : null}
            <Button kind="quiet" label={t('lock.change')} onPress={() => go({ kind: 'change' })} />
          </>
        ) : null}
      </Card>
    </>
  );
}
