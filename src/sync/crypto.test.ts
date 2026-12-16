import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import { createKeyringCodec, deriveKey, newKdfParams, open, seal, unlock, WrongPassphraseError, type Keyring } from './crypto';
import { createSyncEngine } from './engine';
import { LockedFileError, readEncryptedHeader, SyncFormatError } from './format';
import { MemoryFolder } from './memoryTransport';
import { plainCodec } from './transport';

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
/** Tiny Argon2 cost so tests run fast; the app uses DEFAULT_KDF. */
const FAST = { m: 64, t: 1, p: 1 };

async function keyringFor(passphrase: string, sealed: string[] = []): Promise<Keyring> {
  return unlock(passphrase, sealed, random, FAST);
}

describe('sealing files', () => {
  it('round-trips text and hides it', async () => {
    const params = newKdfParams(random, FAST);
    const key = await deriveKey('correct horse', params);
    const sealed = seal('{"secret":"habits"}', key, params, random);
    expect(sealed).not.toContain('habits');
    expect(open(sealed, { primary: params, keys: { [params.salt]: key } })).toBe('{"secret":"habits"}');
  });

  it('gives the same key for the same passphrase and salt, written in any Unicode form', async () => {
    const params = newKdfParams(random, FAST);
    expect(await deriveKey('café', params)).toBe(await deriveKey('café', params));
    expect(await deriveKey('one', params)).not.toBe(await deriveKey('two', params));
  });

  it('refuses a wrong key and a changed file', async () => {
    const params = newKdfParams(random, FAST);
    const key = await deriveKey('right', params);
    const sealed = seal('hello', key, params, random);
    const wrong = await deriveKey('wrong', params);
    expect(() => open(sealed, { primary: null, keys: { [params.salt]: wrong } })).toThrow(WrongPassphraseError);
    const header = JSON.parse(sealed) as { data: string };
    const first = header.data.startsWith('A') ? 'B' : 'A';
    const tampered = sealed.replace(header.data, `${first}${header.data.slice(1)}`);
    expect(() => open(tampered, { primary: null, keys: { [params.salt]: key } })).toThrow(WrongPassphraseError);
  });

  it('reports a file it has no key for as locked', async () => {
    const params = newKdfParams(random, FAST);
    const sealed = seal('x', await deriveKey('p', params), params, random);
    expect(() => open(sealed, { primary: null, keys: {} })).toThrow(LockedFileError);
    await expect(plainCodec.decode(sealed)).rejects.toBeInstanceOf(LockedFileError);
  });

  it('passes plain text through', () => {
    expect(open('{"format":"dinpanji-sync"}', { primary: null, keys: {} })).toBe('{"format":"dinpanji-sync"}');
    expect(readEncryptedHeader('{ not json dinpanji-encrypted')).toBeNull();
    expect(readEncryptedHeader('{"format":"other","x":"dinpanji-encrypted"}')).toBeNull();
    expect(() => readEncryptedHeader('{"format":"dinpanji-encrypted","kdf":{}}')).toThrow(SyncFormatError);
  });
});

describe('unlocking', () => {
  it('starts a new salt when nothing is sealed yet', async () => {
    const keyring = await keyringFor('p');
    expect(keyring.primary?.salt).toBeDefined();
    expect(Object.keys(keyring.keys)).toEqual([keyring.primary?.salt]);
  });

  it('adopts the salt other devices already use, and checks the passphrase', async () => {
    const first = await keyringFor('shared secret');
    const sealed = await createKeyringCodec(first, random).encode('{}');
    const second = await keyringFor('shared secret', [sealed, sealed, '{"plain":true}']);
    expect(second.primary).toEqual(first.primary);
    await expect(keyringFor('guess', [sealed])).rejects.toBeInstanceOf(WrongPassphraseError);
  });

  it('keeps a key for each salt when two devices set up separately', async () => {
    const a = await keyringFor('same');
    const b = await keyringFor('same');
    const fromA = await createKeyringCodec(a, random).encode('a');
    const fromB = await createKeyringCodec(b, random).encode('b');
    const both = await keyringFor('same', [fromA, fromB]);
    const codec = createKeyringCodec(both, random);
    expect([await codec.decode(fromA), await codec.decode(fromB)]).toEqual(['a', 'b']);
  });
});

describe('encrypted sync', () => {
  it('syncs sealed files between devices with the passphrase, and locks out a device without it', async () => {
    const folder = new MemoryFolder();
    const keyring = await keyringFor('pass');
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    const c = createMergeableStore('c');
    const engineA = createSyncEngine({
      store: a,
      device: 'a',
      transport: folder.transport(),
      codec: createKeyringCodec(keyring, random),
    });
    const engineB = createSyncEngine({
      store: b,
      device: 'b',
      transport: folder.transport(),
      codec: createKeyringCodec(keyring, random),
    });
    const engineC = createSyncEngine({
      store: c,
      device: 'c',
      transport: folder.transport(),
    });
    a.setCell('habits', 'h1', 'name', 'Pray on time');
    await engineA.syncOnce();
    expect(await engineA.sealedFiles()).toHaveLength(1);
    await engineB.syncOnce();
    expect(b.getCell('habits', 'h1', 'name')).toBe('Pray on time');
    const locked = await engineC.syncOnce();
    expect(locked.locked).toBe(2);
    expect(c.getTables()).toEqual({});
  });

  it('reads sealed files after turning encryption off, and writes plain ones', async () => {
    const folder = new MemoryFolder();
    const keyring = await keyringFor('pass');
    const a = createMergeableStore('a');
    a.setValue('petName', 'Moss');
    await createSyncEngine({
      store: a,
      device: 'a',
      transport: folder.transport(),
      codec: createKeyringCodec(keyring, random),
    }).syncOnce();
    const b = createMergeableStore('b');
    const off = createKeyringCodec({ ...keyring, primary: null }, random);
    const engineB = createSyncEngine({
      store: b,
      device: 'b',
      transport: folder.transport(),
      codec: off,
    });
    await engineB.syncOnce();
    expect(b.getValue('petName')).toBe('Moss');
    expect(await engineB.sealedFiles()).toHaveLength(1);
  });
});
