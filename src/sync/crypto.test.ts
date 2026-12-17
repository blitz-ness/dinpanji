import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import {
  addRecoveryKey,
  createKeyringCodec,
  deriveKey,
  newKdfParams,
  open,
  seal,
  unlock,
  unlockWithRecoveryKey,
  WrongPassphraseError,
  type Keyring,
} from './crypto';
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

describe('choosing a new passphrase', () => {
  it('starts afresh when the only sealed files are ones this device can already open', async () => {
    const old = await keyringFor('old one');
    const sealed = await createKeyringCodec(old, random).encode('{}');
    const next = await unlock('new one', [sealed, sealed], random, FAST, old.keys);
    expect(next.primary?.salt).not.toBe(old.primary?.salt);
    expect(next.keys[old.primary!.salt]).toBeUndefined();
  });

  it('keeps the same key when the passphrase has not changed', async () => {
    const old = await keyringFor('same');
    const sealed = await createKeyringCodec(old, random).encode('{}');
    expect((await unlock('same', [sealed], random, FAST, old.keys)).primary).toEqual(old.primary);
  });

  it('still refuses a passphrase that does not open a file it has no key for', async () => {
    const mine = await keyringFor('mine');
    const theirs = await createKeyringCodec(await keyringFor('theirs'), random).encode('{}');
    await expect(unlock('typo', [theirs], random, FAST, mine.keys)).rejects.toBeInstanceOf(WrongPassphraseError);
  });
});

describe('recovery key', () => {
  async function withRecovery(passphrase: string) {
    const { keyring, recoveryKey } = addRecoveryKey(await keyringFor(passphrase), random);
    return { keyring, recoveryKey, sealed: await createKeyringCodec(keyring, random).encode('{"a":1}') };
  }

  it('opens the files without the passphrase, however it is typed', async () => {
    const { keyring, recoveryKey, sealed } = await withRecovery('forgotten');
    expect(recoveryKey).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    const typed = [
      recoveryKey,
      ` ${recoveryKey.toLowerCase().replaceAll('-', ' ')} `,
      recoveryKey.replaceAll('0', 'O').replaceAll('1', 'l').replaceAll('-', ''),
    ];
    for (const text of typed) {
      const found = unlockWithRecoveryKey(text, ['{"plain":true}', sealed]);
      expect(found).toEqual(keyring);
      expect(open(sealed, found)).toBe('{"a":1}');
    }
  });

  it('never appears in the file, and neither does the key it opens', async () => {
    const { keyring, recoveryKey, sealed } = await withRecovery('p');
    expect(sealed).not.toContain(recoveryKey);
    expect(sealed).not.toContain(recoveryKey.replaceAll('-', ''));
    expect(sealed).not.toContain(Object.values(keyring.keys)[0]);
  });

  it('refuses a wrong, short or empty key, and files that have none', async () => {
    const { recoveryKey, sealed } = await withRecovery('p');
    const other = await withRecovery('q');
    const none = await createKeyringCodec(await keyringFor('p'), random).encode('{}');
    for (const bad of ['', 'p', recoveryKey.slice(1), `${recoveryKey}0`, other.recoveryKey]) {
      expect(() => unlockWithRecoveryKey(bad, [sealed])).toThrow(WrongPassphraseError);
    }
    expect(() => unlockWithRecoveryKey(recoveryKey, [none])).toThrow(WrongPassphraseError);
  });

  it('refuses a recovery part moved from another file', async () => {
    const mine = await withRecovery('p');
    const other = await withRecovery('q');
    const mixed = JSON.stringify({ ...JSON.parse(mine.sealed), recovery: JSON.parse(other.sealed).recovery });
    expect(() => unlockWithRecoveryKey(other.recoveryKey, [mixed])).toThrow(WrongPassphraseError);
  });

  it('is passed on by a device that joins with the passphrase', async () => {
    const { recoveryKey, sealed } = await withRecovery('p');
    const joined = await keyringFor('p', [sealed]);
    const theirs = await createKeyringCodec(joined, random).encode('{}');
    expect(unlockWithRecoveryKey(recoveryKey, [theirs]).primary).toEqual(joined.primary);
  });

  it('leaves files readable when the recovery part is damaged, and needs encryption to be on', async () => {
    const { keyring, sealed } = await withRecovery('p');
    const damaged = JSON.stringify({ ...JSON.parse(sealed), recovery: { nonce: 3 } });
    expect(open(damaged, keyring)).toBe('{"a":1}');
    expect(() => addRecoveryKey({ primary: null, keys: keyring.keys }, random)).toThrow();
  });
});
