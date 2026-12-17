import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Chips } from '../components';
import { useClock, useDuration } from '../format';

const DialSheet = lazy(() => import('./DialSheet'));

const OTHER = -1;

export interface TimePickProps {
  label?: string;
  /** What the clock's sheet is called when the screen already shows the name. */
  name?: string;
  info?: string;
  /** Minutes: a length of time, or the time after midnight with `clock`. */
  value: number;
  onChange: (minutes: number) => void;
  /** The times most people want, one tap away. */
  quick: readonly number[];
  min: number;
  max: number;
  clock?: boolean;
}

/** Every time in the app is picked the same way: a few usual ones to tap, and a clock to turn for any other minute. */
export function TimePick({ label, name, info, value, onChange, quick, min, max, clock = false }: TimePickProps) {
  const { t } = useTranslation();
  const time = useClock();
  const length = useDuration();
  const format = clock ? time : length;
  const [open, setOpen] = useState(false);
  const usual = quick.includes(value);
  return (
    <>
      <Chips<number>
        radio
        label={label}
        info={info}
        options={[
          ...quick.map((n) => ({ value: n, label: format(n) })),
          {
            value: OTHER,
            emoji: '⏰',
            label: usual ? t('dial.other') : format(value),
            accessibilityLabel: usual ? t('dial.other') : `${format(value)}, ${t('dial.other')}`,
          },
        ]}
        selected={[usual ? value : OTHER]}
        onToggle={(n) => (n === OTHER ? setOpen(true) : onChange(n))}
      />
      {open ? (
        <Suspense fallback={null}>
          <DialSheet
            title={label ?? name ?? t('dial.other')}
            value={value}
            min={min}
            max={max}
            clock={clock}
            onClose={() => setOpen(false)}
            onSet={(n) => {
              setOpen(false);
              onChange(n);
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
