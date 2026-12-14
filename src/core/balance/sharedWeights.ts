/**
 * Shared starting weights for the burnout forecast's recovery inputs, trained by
 * scripts/train-balance.py on the public LifeSnaps dataset (CC BY 4.0); see ADR 0047.
 * Generated: don't edit by hand. null means the research weights are used.
 */
export const SHARED_BALANCE: {
  weights: Record<string, number>;
  people: number;
  days: number;
  error: number;
  researchError: number;
} | null = null;
