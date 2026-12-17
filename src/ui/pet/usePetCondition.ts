import { petCondition, type PetCondition } from '@/core/pet/condition';
import { useDayLogs, useToday } from '@/store/hooks';

import { useCharge } from '../pulse/useCharge';

/** How you are today, as the pet shows it. */
export function usePetCondition(): PetCondition {
  const today = useToday();
  return petCondition(useCharge(today)?.level ?? null, useDayLogs(), today);
}
