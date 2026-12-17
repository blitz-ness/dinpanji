/**
 * The mirror (Can't Hurt Me's accountability mirror): a truth you own up to and one step about it. Like free writing it
 * stays in this device's own storage, never syncs and is in no export.
 */
import { isDayKey, type DayKey } from '@/core/dates';

import { getLocal, setLocal } from './local';

const KEY = 'mirror';
export const MAX_TRUTH = 300;
export const MAX_STEP = 120;
const MAX_LINES = 100;

export interface MirrorLine {
  id: number;
  day: DayKey;
  truth: string;
  step: string;
  done: boolean;
}

const isLine = (v: unknown): v is MirrorLine => {
  const l = v as MirrorLine | null;
  return (
    typeof l === 'object' &&
    l !== null &&
    typeof l.id === 'number' &&
    isDayKey(l.day) &&
    typeof l.truth === 'string' &&
    typeof l.step === 'string' &&
    typeof l.done === 'boolean'
  );
};

/** Newest first. */
export function readMirror(): MirrorLine[] {
  try {
    const raw: unknown = JSON.parse(getLocal(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter(isLine).sort((a, b) => b.id - a.id) : [];
  } catch {
    return [];
  }
}

const write = (lines: MirrorLine[]) => setLocal(KEY, JSON.stringify(lines));

/** False when there is nothing to keep, no room left on the device, or the list is full. */
export function addMirror(day: DayKey, truth: string, step: string, now: number): boolean {
  const lines = readMirror();
  const said = truth.trim().slice(0, MAX_TRUTH);
  if (!said || lines.length >= MAX_LINES) return false;
  const id = Math.max(now, (lines[0]?.id ?? 0) + 1);
  return write([{ id, day, truth: said, step: step.trim().slice(0, MAX_STEP), done: false }, ...lines]);
}

export function toggleMirror(id: number): boolean {
  return write(readMirror().map((l) => (l.id === id ? { ...l, done: !l.done } : l)));
}

export function removeMirror(id: number): boolean {
  return write(readMirror().filter((l) => l.id !== id));
}
