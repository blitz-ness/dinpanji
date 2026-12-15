/**
 * Reading the phone's health store. This file is used on the web, where
 * there is nothing to read; healthConnect.android.ts reads Health Connect and
 * healthConnect.ios.ts reads Apple Health.
 */
import type { DayKey } from '@/core/dates';
import type { HealthReadings, HealthSource } from '@/core/health/health';
import type { VitalField } from '@/core/health/vitals';

export type HealthStatus = 'ready' | 'needsUpdate' | 'unavailable';

export const healthSupported = false;
/** The i18n block that names this phone's health store. */
export const healthText = 'health';
/** Whether a reading of 0 may mean "no access", so it mustn't clear a row. */
export const healthKeepOnZero = false;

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

export async function requestSleep(): Promise<boolean> {
  return false;
}

export async function sleepGranted(): Promise<boolean> {
  return false;
}

export async function readSleep(_days: DayKey[]): Promise<Map<DayKey, number>> {
  return new Map();
}

/** Heart and sleep-stage readings for one day. */
export interface BodyReading {
  restingHr: number;
  hrv: number;
  deep: number;
  rem: number;
}

export async function requestBodySignals(): Promise<boolean> {
  return false;
}

export async function bodySignalsGranted(): Promise<boolean> {
  return false;
}

export async function readBodySignals(_days: DayKey[]): Promise<Map<DayKey, Partial<BodyReading>>> {
  return new Map();
}

/** Health Connect only; other phones read nothing here. */
export async function requestVitals(): Promise<number> {
  return 0;
}

export async function vitalsGranted(): Promise<number> {
  return 0;
}

export async function backgroundGranted(): Promise<boolean> {
  return false;
}

export async function readVitals(_days: DayKey[]): Promise<Map<DayKey, Partial<Record<VitalField, number>>>> {
  return new Map();
}
