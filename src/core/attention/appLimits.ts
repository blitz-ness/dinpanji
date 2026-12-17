/**
 * A rule for each app (Digital Minimalism: decide how you use it, or it decides for you): so many minutes a day, and one
 * notice when they are used up. Nothing is blocked. Android only, and kept on the phone the apps are on.
 */
import type { AppSpan } from '../balance/work';

export const APP_MINUTES = { min: 1, max: 480, default: 30 } as const;
export const MAX_APP_LIMITS = 10;

export interface AppLimit {
  /** The app's package name. */
  id: string;
  label: string;
  minutes: number;
}

/** What the phone needs to keep watch while Sirel is closed, words included. */
export interface AppNotice {
  id: string;
  minutes: number;
  title: string;
  body: string;
}

export function normaliseAppLimits(value: unknown): AppLimit[] {
  if (!Array.isArray(value)) return [];
  const out = new Map<string, AppLimit>();
  for (const raw of value as Partial<AppLimit>[]) {
    if (typeof raw !== 'object' || raw === null || typeof raw.id !== 'string' || !raw.id || out.has(raw.id)) continue;
    if (typeof raw.minutes !== 'number' || !Number.isFinite(raw.minutes)) continue;
    const minutes = Math.min(APP_MINUTES.max, Math.max(APP_MINUTES.min, Math.round(raw.minutes)));
    const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 60) : raw.id;
    out.set(raw.id, { id: raw.id, label, minutes });
    if (out.size === MAX_APP_LIMITS) break;
  }
  return [...out.values()];
}

/** Whole minutes each app was in front since `from`; a stretch that began earlier counts from there. */
export function minutesUsed(spans: readonly AppSpan[], from: number): Map<string, number> {
  const ms = new Map<string, number>();
  for (const s of spans) ms.set(s.app, (ms.get(s.app) ?? 0) + Math.max(0, s.end - Math.max(s.start, from)));
  return new Map([...ms].map(([app, n]) => [app, Math.floor(n / 60_000)]));
}
