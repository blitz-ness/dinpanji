import { useMemo } from 'react';
import { useValue } from 'tinybase/ui-react';

import { charge, type Charge } from '@/core/charge/charge';
import { chargeSkip, parseCounts } from '@/core/charge/counts';
import { sleepNeedFromText } from '@/core/persona/sleepNeed';
import { useDayLogs } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { useSignals } from '@/store/signals';
import { useVitals } from '@/store/vitals';

/** Today's Charge from what the person chose to count, or null when nothing was read. */
export function useCharge(today: string): Charge | null {
  const dayLogs = useDayLogs();
  const signals = useSignals();
  const vitals = useVitals();
  const sleepNeed = sleepNeedFromText(useValue(VALUES.persona));
  const saved = useValue(VALUES.pulseCounts);
  return useMemo(
    () => charge({ today, dayLogs, signals, vitals, sleepNeed, skip: chargeSkip(parseCounts(saved)) }),
    [today, dayLogs, signals, vitals, sleepNeed, saved],
  );
}
