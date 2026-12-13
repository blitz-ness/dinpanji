/**
 * Weights learned offline from a public dataset of many people (ADR 0036), written by scripts/train-shared.py
 * through the "Train the shared model" workflow. Null until that has run: the models then start from the research
 * weights alone. Edit only by rerunning the workflow.
 */
import type { SharedWeights } from './shared';

export const SHARED_WEIGHTS: SharedWeights | null = null;
