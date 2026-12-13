/**
 * Weights learned offline from a public dataset of many people (ADR 0036), written by scripts/train-shared.py
 * through the "Train the shared model" workflow. Null until that has run: the models then start from the research
 * weights alone. Edit only by rerunning the workflow.
 */
import type { SharedWeights } from './shared';

export const SHARED_WEIGHTS: SharedWeights | null = {
  dataset: 'LifeSnaps (Yfantidou et al. 2022, CC BY 4.0)',
  people: 66,
  trained: '2026-12-13',
  energy: [0.05, 0.104, 0.333, 0.002, -0.017, 0.361, 0.075, 0.032, -0.2],
  mood: [0.01, 0.039, 0.352, 0.075, 0.048, -0.01, -0.067, 0.065, -0.15],
};
