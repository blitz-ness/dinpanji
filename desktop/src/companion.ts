/**
 * The sync side of the laptop companion. It joins the person's Drive sync as
 * one more device, holding the same merged store as their phone, and writes
 * one row a day to the computerUse table: minutes in use, minutes in use late
 * at night, and the longest stretch without a break. The phone folds those
 * rows into its daily signals.
 */
import type { MergeableStore } from 'tinybase';

import {
  computerAppId,
  isAppKind,
  normaliseWorkHours,
  tableToExtraWork,
  withExtraWork,
  trackedComputerApps,
  workRowId,
  workUseByDay,
  WORK_KEEP_DAYS,
  type AppKind,
  type AppSpan,
} from '@/core/balance/work';
import { COMPUTER_KEEP_DAYS, computerRowId, computerUseByDay, normaliseComputerDay } from '@/core/computer/computer';
import { addDays, dayKey, type DayKey } from '@/core/dates';
import type { TimeSpan } from '@/core/health/health';
import { createKeyringCodec, type Keyring, type RandomBytes } from '@/sync/crypto';
import { createSyncEngine, type SyncResult } from '@/sync/engine';
import { readEncryptedHeader } from '@/sync/format';
import { plainCodec, type SyncTransport } from '@/sync/transport';

export const TABLE = 'computerUse';
/** Days written on each round; older days were already written and don't change. */
export const WRITE_DAYS = 7;

export interface Tracking {
  measuredFrom: number;
  spans: TimeSpan[];
  /** True when the person turned on counting minutes in work apps on this computer. */
  appsOn?: boolean;
  /** Times in the apps marked as work or both, by the names this computer reports. */
  apps?: AppSpan[];
}

export const WORK_TABLE = 'workUse';
export const APPS_TABLE = 'workApps';

/** The kinds the person gave apps, from the synced store. */
export function appKinds(store: MergeableStore): Map<string, AppKind> {
  const out = new Map<string, AppKind>();
  const table = store.getTable(APPS_TABLE);
  for (const [app, row] of Object.entries(table)) if (isAppKind(row.kind)) out.set(app, row.kind);
  return out;
}

/** The computer apps to keep times for: the ones marked, or known, as work or both. */
export function watchedApps(store: MergeableStore): string[] {
  return trackedComputerApps(appKinds(store));
}

/**
 * Writes this computer's minutes in work apps for the recent days, with the
 * working hours set on the phone, and removes its own rows older than the
 * phone keeps. With work apps turned off it removes all of its rows.
 */
export function writeWorkRows(store: MergeableStore, device: string, tracking: Tracking, now: Date): number {
  let changed = 0;
  const mine = (id: string) => id.slice(0, id.lastIndexOf('|')) === device;
  store.transaction(() => {
    if (!tracking.appsOn) {
      for (const id of store.getRowIds(WORK_TABLE))
        if (mine(id)) {
          store.delRow(WORK_TABLE, id);
          changed += 1;
        }
      return;
    }
    const days = recentDays(now);
    const firstDay = dayKey(new Date(tracking.measuredFrom));
    const spans = (tracking.apps ?? []).map((s) => ({ ...s, app: computerAppId(s.app) }));
    const use = workUseByDay(
      spans,
      appKinds(store),
      withExtraWork(normaliseWorkHours(store.getValue('workHours')), tableToExtraWork(store.getTable('extraWork'))),
      days,
    );
    for (const day of days) {
      const value = use.get(day);
      if (!value || day < firstDay) continue;
      const id = workRowId(device, day);
      const current = store.getRow(WORK_TABLE, id);
      for (const [cell, next] of Object.entries(value)) {
        if (current[cell] !== next) {
          store.setCell(WORK_TABLE, id, cell, next);
          changed += 1;
        }
      }
    }
    const oldest = addDays(dayKey(now), -WORK_KEEP_DAYS);
    for (const id of store.getRowIds(WORK_TABLE)) {
      if (mine(id) && id.slice(id.lastIndexOf('|') + 1) < oldest) {
        store.delRow(WORK_TABLE, id);
        changed += 1;
      }
    }
  });
  return changed;
}

/** The days to write, oldest first, ending today. */
export function recentDays(now: Date, count = WRITE_DAYS): DayKey[] {
  const today = dayKey(now);
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

/**
 * Writes this computer's rows for the recent days and removes its own rows
 * older than the phone keeps. Only cells that changed are set, so a round
 * with nothing new leaves the store's hashes alone and nothing is uploaded.
 */
export function writeComputerRows(store: MergeableStore, device: string, name: string, tracking: Tracking, now: Date): number {
  let changed = 0;
  const days = recentDays(now);
  const use = computerUseByDay(tracking.spans, days, tracking.measuredFrom);
  const firstDay = dayKey(new Date(tracking.measuredFrom));
  store.transaction(() => {
    for (const day of days) {
      const value = use.get(day);
      // A day before tracking started is unknown, not zero.
      if (!value || day < firstDay) continue;
      const row = { active: value.active, late: value.late, stretch: value.stretch, name };
      const id = computerRowId(device, day);
      const current = store.getRow(TABLE, id);
      for (const [cell, next] of Object.entries(row)) {
        if (current[cell] !== next) {
          store.setCell(TABLE, id, cell, next);
          changed += 1;
        }
      }
    }
    const oldest = addDays(dayKey(now), -COMPUTER_KEEP_DAYS);
    for (const id of store.getRowIds(TABLE)) {
      const row = normaliseComputerDay(id, store.getRow(TABLE, id));
      if (row && row.device === device && row.day < oldest) {
        store.delRow(TABLE, id);
        changed += 1;
      }
    }
  });
  return changed;
}

export type RoundResult =
  | { kind: 'synced'; result: SyncResult; devices: number }
  /** Other devices seal their files with a passphrase this computer doesn't have yet. */
  | { kind: 'locked' };

interface CompanionOptions {
  store: MergeableStore;
  device: string;
  name: string;
  transport: SyncTransport;
  keyring: Keyring | null;
  random: RandomBytes;
  readTracking: () => Promise<Tracking>;
  /** Tells the sampler which apps to keep times for, after each merge. */
  setWatched?: (names: string[]) => Promise<void>;
  now?: () => Date;
}

export class SealedFolderError extends Error {
  constructor() {
    super('Other devices seal their sync files with a passphrase');
    this.name = 'SealedFolderError';
  }
}

/**
 * Without a passphrase, refuses to save as soon as it has seen a sealed file,
 * so a person who turns on encryption on the phone never gets a plain copy
 * of their data written next to it by this computer.
 */
export function guardPlain(transport: SyncTransport): SyncTransport {
  let sawSealed = false;
  const check = () => {
    if (sawSealed) throw new SealedFolderError();
  };
  return {
    list: () => transport.list(),
    async read(id) {
      const text = await transport.read(id);
      if (readEncryptedHeader(text)) sawSealed = true;
      return text;
    },
    async create(name, body) {
      check();
      return transport.create(name, body);
    },
    async update(id, body) {
      check();
      return transport.update(id, body);
    },
  };
}

export function createCompanion({
  store,
  device,
  name,
  transport,
  keyring,
  random,
  readTracking,
  setWatched,
  now = () => new Date(),
}: CompanionOptions) {
  const codec = keyring ? createKeyringCodec(keyring, random) : plainCodec;
  const engine = createSyncEngine({ store, device, transport: keyring ? transport : guardPlain(transport), codec });
  let merged = false;

  return {
    engine,
    /** Merges what the other devices have, adds this computer's minutes, and saves. */
    async round(): Promise<RoundResult> {
      try {
        if (!merged) {
          await engine.syncOnce();
          merged = true;
        }
        if (setWatched) await setWatched(watchedApps(store));
        const tracking = await readTracking();
        writeComputerRows(store, device, name, tracking, now());
        writeWorkRows(store, device, tracking, now());
        const result = await engine.syncOnce();
        return { kind: 'synced', result, devices: result.devices };
      } catch (error) {
        if (error instanceof SealedFolderError) return { kind: 'locked' };
        throw error;
      }
    },
  };
}
