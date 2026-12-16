import { useMemo, type ReactNode } from 'react';

import { scoredChecks } from '@/core/balance/cbi';
import type { WorkDay } from '@/core/balance/work';
import { useBurnoutChecks, useWorkDays } from '@/store/work';

export interface WorkData {
  work: WorkDay[];
  burnout: { day: string; score: number }[];
}

/** Hands the work days and scored burnout checks to a page outside this area, which loads this on demand. */
export function WorkFeed({ children }: { children: (data: WorkData) => ReactNode }) {
  const work = useWorkDays();
  const checks = useBurnoutChecks();
  const data = useMemo(() => ({ work, burnout: scoredChecks(checks) }), [work, checks]);
  return children(data);
}
