import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import { computerRowId } from '@/core/computer/computer';
import { createKeyringCodec, unlock } from '@/sync/crypto';
import { createSyncEngine } from '@/sync/engine';
import { MemoryFolder } from '@/sync/memoryTransport';

import { createCompanion, recentDays, TABLE, watchedApps, WORK_TABLE, writeComputerRows, writeWorkRows, type Tracking } from './companion';

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const FAST = { m: 64, t: 1, p: 1 };
const MIN = 60_000;

/** Local noon on 14 December 2026, so day boundaries are clear. */
const NOW = new Date(2026, 11, 14, 12, 0);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

const tracking: Tracking = {
  measuredFrom: at(12, 9),
  spans: [
    { start: at(13, 9), end: at(13, 11) },
    { start: at(14, 0, 30), end: at(14, 1, 0) },
    { start: at(14, 9), end: at(14, 10) },
  ],
};

describe('recentDays', () => {
  it('ends today and runs oldest first', () => {
    expect(recentDays(NOW, 3)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
  });
});

describe('writeComputerRows', () => {
  it('writes a row per measured day and nothing before tracking began', () => {
    const store = createMergeableStore('a');
    writeComputerRows(store, 'pc-1', 'Desk', tracking, NOW);
    expect(store.getRowIds(TABLE)).toEqual([
      computerRowId('pc-1', '2026-12-12'),
      computerRowId('pc-1', '2026-12-13'),
      computerRowId('pc-1', '2026-12-14'),
    ]);
    expect(store.getRow(TABLE, computerRowId('pc-1', '2026-12-13'))).toEqual({ active: 120, late: 0, stretch: 120, name: 'Desk' });
    expect(store.getRow(TABLE, computerRowId('pc-1', '2026-12-14'))).toMatchObject({ active: 90, late: 30 });
    // Tracking began the morning of the 12th, so the night before it is unknown.
    expect(store.getRow(TABLE, computerRowId('pc-1', '2026-12-12'))).toMatchObject({ active: 0, late: -1 });
  });

  it('changes nothing on a second round with no new minutes', () => {
    const store = createMergeableStore('a');
    writeComputerRows(store, 'pc-1', 'Desk', tracking, NOW);
    expect(writeComputerRows(store, 'pc-1', 'Desk', tracking, NOW)).toBe(0);
  });

  it('drops its own old rows and leaves other computers alone', () => {
    const store = createMergeableStore('a');
    store.setRow(TABLE, computerRowId('pc-1', '2026-09-01'), { active: 5, late: 0, stretch: 5, name: 'Desk' });
    store.setRow(TABLE, computerRowId('pc-2', '2026-09-01'), { active: 5, late: 0, stretch: 5, name: 'Work' });
    writeComputerRows(store, 'pc-1', 'Desk', tracking, NOW);
    expect(store.hasRow(TABLE, computerRowId('pc-1', '2026-09-01'))).toBe(false);
    expect(store.hasRow(TABLE, computerRowId('pc-2', '2026-09-01'))).toBe(true);
  });
});

describe('createCompanion', () => {
  it('shares its minutes with the phone through the folder', async () => {
    const folder = new MemoryFolder();
    const phone = createMergeableStore('phone');
    phone.setRow('habits', 'h1', { name: 'Read' });
    const phoneEngine = createSyncEngine({ store: phone, device: 'phone', transport: folder.transport() });
    await phoneEngine.syncOnce();

    const store = createMergeableStore('pc');
    const companion = createCompanion({
      store,
      device: 'pc-1',
      name: 'Desk',
      transport: folder.transport(),
      keyring: null,
      random,
      readTracking: () => Promise.resolve(tracking),
      now: () => NOW,
    });
    expect(await companion.round()).toMatchObject({ kind: 'synced', devices: 2 });
    expect(store.getCell('habits', 'h1', 'name')).toBe('Read');

    await phoneEngine.syncOnce();
    expect(phone.getCell(TABLE, computerRowId('pc-1', '2026-12-13'), 'active')).toBe(120);
  });

  it('stops without writing when the phone seals its files and this computer has no passphrase', async () => {
    const folder = new MemoryFolder();
    const keyring = await unlock('correct horse', [], random, FAST);
    const phone = createMergeableStore('phone');
    phone.setRow('habits', 'h1', { name: 'Read' });
    await createSyncEngine({
      store: phone,
      device: 'phone',
      transport: folder.transport(),
      codec: createKeyringCodec(keyring, random),
    }).syncOnce();

    const companion = createCompanion({
      store: createMergeableStore('pc'),
      device: 'pc-1',
      name: 'Desk',
      transport: folder.transport(),
      keyring: null,
      random,
      readTracking: () => Promise.resolve(tracking),
      now: () => NOW,
    });
    expect(await companion.round()).toEqual({ kind: 'locked' });
    expect(folder.list().map((file) => file.name)).toEqual(['dinpanji-device-phone.json']);
  });

  it('syncs sealed files once it has the passphrase', async () => {
    const folder = new MemoryFolder();
    const keyring = await unlock('correct horse', [], random, FAST);
    const phone = createMergeableStore('phone');
    phone.setRow('habits', 'h1', { name: 'Read' });
    await createSyncEngine({
      store: phone,
      device: 'phone',
      transport: folder.transport(),
      codec: createKeyringCodec(keyring, random),
    }).syncOnce();

    const store = createMergeableStore('pc');
    const sealed = await createSyncEngine({ store, device: 'x', transport: folder.transport() }).sealedFiles();
    const own = await unlock('correct horse', sealed, random, FAST);
    const companion = createCompanion({
      store,
      device: 'pc-1',
      name: 'Desk',
      transport: folder.transport(),
      keyring: own,
      random,
      readTracking: () => Promise.resolve(tracking),
      now: () => NOW,
    });
    expect(await companion.round()).toMatchObject({ kind: 'synced' });
    expect(store.getCell('habits', 'h1', 'name')).toBe('Read');
    const body = await folder.transport().read(folder.list().find((f) => f.name.includes('pc-1'))!.id);
    expect(body).not.toContain('Desk');
  });
});

describe('work apps', () => {
  const withApps: Tracking = {
    ...tracking,
    appsOn: true,
    apps: [
      { app: 'slack', start: at(14, 9), end: at(14, 10) },
      { app: 'slack', start: at(14, 20), end: at(14, 20, 30) },
      { app: 'figma', start: at(14, 11), end: at(14, 11, 45) },
    ],
  };

  it('writes minutes in work apps with the working hours from the phone', () => {
    const store = createMergeableStore('pc');
    store.setValue('workHours', JSON.stringify({ start: 540, end: 1020, days: [0, 1, 2, 3, 4, 5, 6] }));
    store.setRow('workApps', 'pc:figma', { kind: 'work', label: 'Figma' });
    writeWorkRows(store, 'pc-1', withApps, NOW);
    expect(store.getRow(WORK_TABLE, 'pc-1|2026-12-14')).toMatchObject({ work: 135, after: 30, first: 540, last: 20 * 60 + 30 });
    // Days before tracking started stay unknown.
    expect(store.hasRow(WORK_TABLE, 'pc-1|2026-12-10')).toBe(false);
  });

  it('removes its own rows when work apps are turned off', () => {
    const store = createMergeableStore('pc');
    writeWorkRows(store, 'pc-1', withApps, NOW);
    store.setRow(WORK_TABLE, 'phone-1|2026-12-14', { work: 10 });
    writeWorkRows(store, 'pc-1', { ...withApps, appsOn: false }, NOW);
    expect(store.getRowIds(WORK_TABLE)).toEqual(['phone-1|2026-12-14']);
  });

  it('watches known and marked apps, not ones marked as not work', () => {
    const store = createMergeableStore('pc');
    store.setRow('workApps', 'pc:slack', { kind: 'personal' });
    store.setRow('workApps', 'pc:figma', { kind: 'both' });
    const names = watchedApps(store);
    expect(names).toContain('figma');
    expect(names).toContain('zoom.us');
    expect(names).not.toContain('slack');
  });
});
