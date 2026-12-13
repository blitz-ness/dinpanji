/**
 * Health Connect is Android only. This file is used on the web and on iOS,
 * where there is nothing to read; healthConnect.android.ts is the real one.
 */
import type { DayKey } from '@/core/dates';
import type { HealthReadings, HealthSource } from '@/core/health/health';

export type HealthStatus = 'ready' | 'needsUpdate' | 'unavailable';

export const healthSupported = false;

export async function healthStatus(): Promise<HealthStatus> {
  return 'unavailable';
}

export async function requestHealth(_sources: HealthSource[]): Promise<HealthSource[]> {
  return [];
}

export async function grantedHealth(): Promise<HealthSource[]> {
  return [];
}

export async function readHealth(_sources: HealthSource[], _days: DayKey[]): Promise<HealthReadings> {
  return {};
}

export function openHealthSettings(): void {}
