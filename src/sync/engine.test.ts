import * as fc from 'fast-check';
import type { MergeableStore } from 'tinybase';
import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import { createSyncEngine } from './engine';
import { fileNameFor, LockedFileError } from './format';
import { MemoryFolder } from './memoryTransport';
import type { SyncCodec } from './transport';

function device(folder: MemoryFolder, id: string, codec?: SyncCodec) {
  const store = createMergeableStore(id);
  const engine = createSyncEngine({ store, device: id, transport: folder.transport(), codec, now: () => 1 });
  return { store, engine };
}

describe('sync engine', () => {
  it('copies a habit from one device to another', async () => {
    const folder = new MemoryFolder();
    const a = device(folder, 'a');
    const b = device(folder, 'b');
    a.store.setCell('habits', 'h1', 'name', 'Read');
    expect((await a.engine.syncOnce()).wrote).toBe(true);
    const result = await b.engine.syncOnce();
    expect(result).toMatchObject({ merged: 1, wrote: true, devices: 2 });
    expect(b.store.getCell('habits', 'h1', 'name')).toBe('Read');
  });

  it('keeps both sides of edits made offline on two devices', async () => {
    const folder = new MemoryFolder();
    const a = device(folder, 'a');
    const b = device(folder, 'b');
    a.store.setCell('checkIns', 'h1|2026-12-12|a', 'count', 1);
    b.store.setCell('checkIns', 'h1|2026-12-12|b', 'count', 1);
    await a.engine.syncOnce();
    await b.engine.syncOnce();
    await a.engine.syncOnce();
    expect(a.store.getTables()).toEqual(b.store.getTables());
    expect(Object.keys(a.store.getTable('checkIns'))).toHaveLength(2);
  });

  it('does not rewrite its file when nothing changed', async () => {
    const folder = new MemoryFolder();
    const a = device(folder, 'a');
    a.store.setValue('petName', 'Moss');
    await a.engine.syncOnce();
    const again = await a.engine.syncOnce();
    expect(again).toMatchObject({ merged: 0, wrote: false });
  });

  it('settles after one exchange instead of writing back and forth', async () => {
    const folder = new MemoryFolder();
    const a = device(folder, 'a');
    const b = device(folder, 'b');
    a.store.setValue('petName', 'Moss');
    await a.engine.syncOnce();
    await b.engine.syncOnce();
    expect((await a.engine.syncOnce()).wrote).toBe(false);
    expect((await b.engine.syncOnce()).wrote).toBe(false);
  });

  it('skips a damaged file and still merges the rest', async () => {
    const folder = new MemoryFolder();
    folder.put(fileNameFor('broken'), 'not json');
    folder.put('someone-elses-file.txt', 'hello');
    const a = device(folder, 'a');
    a.store.setValue('petName', 'Moss');
    await a.engine.syncOnce();
    const b = device(folder, 'b');
    const result = await b.engine.syncOnce();
    expect(result.merged).toBe(1);
    expect(result.skipped).toEqual([{ name: fileNameFor('broken'), reason: 'not JSON' }]);
    expect(b.store.getValue('petName')).toBe('Moss');
    // A broken file is not retried until it changes.
    expect((await b.engine.syncOnce()).skipped).toEqual([]);
  });

  it('restores its own data from its own file after the local data was lost', async () => {
    const folder = new MemoryFolder();
    const first = device(folder, 'a');
    first.store.setCell('habits', 'h1', 'name', 'Walk');
    await first.engine.syncOnce();
    const again = device(folder, 'a');
    await again.engine.syncOnce();
    expect(again.store.getCell('habits', 'h1', 'name')).toBe('Walk');
    expect(folder.list()).toHaveLength(1);
  });

  it('shares one round between two callers', async () => {
    const folder = new MemoryFolder();
    const a = device(folder, 'a');
    a.store.setValue('petName', 'Moss');
    const [one, two] = await Promise.all([a.engine.syncOnce(), a.engine.syncOnce()]);
    expect(one).toBe(two);
    expect(folder.list()).toHaveLength(1);
  });

  it('passes files through the codec both ways', async () => {
    const folder = new MemoryFolder();
    const codec: SyncCodec = {
      encode: (text) => Promise.resolve(text.split('').reverse().join('')),
      decode: (text) => Promise.resolve(text.split('').reverse().join('')),
    };
    const a = device(folder, 'a', codec);
    const b = device(folder, 'b', codec);
    a.store.setValue('petName', 'Moss');
    await a.engine.syncOnce();
    await b.engine.syncOnce();
    expect(b.store.getValue('petName')).toBe('Moss');
  });
});

type Op =
  | { kind: 'set'; device: number; table: string; row: string; cell: string; value: number }
  | { kind: 'delete'; device: number; table: string; row: string }
  | { kind: 'value'; device: number; value: string }
  | { kind: 'sync'; device: number };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant('set' as const),
    device: fc.nat(3),
    table: fc.constantFrom('habits', 'checkIns'),
    row: fc.constantFrom('r1', 'r2', 'r3'),
    cell: fc.constantFrom('a', 'b'),
    value: fc.integer({ min: 0, max: 5 }),
  }),
  fc.record({
    kind: fc.constant('delete' as const),
    device: fc.nat(3),
    table: fc.constantFrom('habits', 'checkIns'),
    row: fc.constantFrom('r1', 'r2', 'r3'),
  }),
  fc.record({ kind: fc.constant('value' as const), device: fc.nat(3), value: fc.constantFrom('Moss', 'Sky', 'Pip') }),
  fc.record({ kind: fc.constant('sync' as const), device: fc.nat(3) }),
);

function apply(store: MergeableStore, op: Exclude<Op, { kind: 'sync' }>) {
  if (op.kind === 'set') store.setCell(op.table, op.row, op.cell, op.value);
  else if (op.kind === 'delete') store.delRow(op.table, op.row);
  else store.setValue('petName', op.value);
}

describe('sync engine properties', () => {
  it('brings every device to the same data, whatever the order of edits and syncs', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 4 }), fc.array(opArb, { maxLength: 40 }), async (count, ops) => {
        const folder = new MemoryFolder();
        const devices = Array.from({ length: count }, (_, i) => device(folder, `d${i}`));
        for (const op of ops) {
          const target = devices[op.device % count];
          if (!target) continue;
          if (op.kind === 'sync') await target.engine.syncOnce();
          else apply(target.store, op);
        }
        // Two full passes let every device see every other device's last file.
        for (let pass = 0; pass < 2; pass += 1) {
          for (const d of devices) await d.engine.syncOnce();
        }
        const expected = devices[0]?.store.getContent();
        for (const d of devices) expect(d.store.getContent()).toEqual(expected);
      }),
      { numRuns: 150 },
    );
  });
});

describe('what other devices do with their files', () => {
  const locking: SyncCodec = {
    encode: (text) => Promise.resolve(text),
    decode: (text) => (text.includes('"device":"locked"') ? Promise.reject(new LockedFileError()) : Promise.resolve(text)),
  };

  it('keeps counting a locked file on later rounds, until it opens or goes away', async () => {
    const folder = new MemoryFolder();
    await device(folder, 'locked').engine.syncOnce();
    const a = device(folder, 'a', locking);
    expect((await a.engine.syncOnce()).locked).toBe(1);
    expect((await a.engine.syncOnce()).locked).toBe(1);
  });

  it('counts the other devices whose files anyone can read, not its own', async () => {
    const folder = new MemoryFolder();
    await device(folder, 'b').engine.syncOnce();
    await device(folder, 'locked').engine.syncOnce();
    const a = device(folder, 'a', locking);
    expect((await a.engine.syncOnce()).plain).toBe(1);
    expect((await a.engine.syncOnce()).plain).toBe(1);
  });

  it('never writes over its own file while that is locked, unless told to start over', async () => {
    const folder = new MemoryFolder();
    const id = folder.put(fileNameFor('locked'), '{"device":"locked","sealed":true}');
    const back = device(folder, 'locked', locking);
    back.store.setValue('petName', 'Moss');
    for (let round = 0; round < 2; round += 1) {
      expect(await back.engine.syncOnce()).toMatchObject({ wrote: false, locked: 1, ownLocked: true });
    }
    expect(await folder.transport().read(id)).toContain('sealed');
    back.engine.startOver();
    expect(await back.engine.syncOnce()).toMatchObject({ wrote: true, locked: 0, ownLocked: false });
    expect(await folder.transport().read(id)).toContain('Moss');
  });

  it('reads a file again after the connection dropped, and leaves its own alone until then', async () => {
    const folder = new MemoryFolder();
    const before = device(folder, 'a');
    before.store.setValue('petName', 'Moss');
    await before.engine.syncOnce();
    await device(folder, 'b').engine.syncOnce();
    const transport = folder.transport();
    const offline = { own: true, other: true };
    const [own, other] = folder.list().map((file) => file.id);
    const store = createMergeableStore('a');
    const engine = createSyncEngine({
      store,
      device: 'a',
      transport: {
        ...transport,
        read: (id) =>
          (id === own && offline.own) || (id === other && offline.other) ? Promise.reject(new Error('offline')) : transport.read(id),
      },
    });
    await expect(engine.syncOnce()).rejects.toThrow('offline');
    expect(folder.list()[0]!.version).toBe('1');
    offline.own = false;
    expect((await engine.syncOnce()).skipped).toHaveLength(1);
    expect(store.getValue('petName')).toBe('Moss');
    offline.other = false;
    expect((await engine.syncOnce()).merged).toBe(1);
  });
});
