import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { fromBase64, toBase64, utf8Decode, utf8Encode } from './base64';
import { ENCRYPTED_FORMAT, LockedFileError, readEncryptedHeader, type KdfParams, type WrappedKey } from './format';
import type { SyncCodec } from './transport';

/** OWASP's recommended Argon2id setting: 19 MiB of memory, two passes. A few seconds on a phone, once per device. */
export const DEFAULT_KDF = { m: 19456, t: 2, p: 1 } as const;
const KEY_BYTES = 32;
const NONCE_BYTES = 24;
const SALT_BYTES = 16;

export type RandomBytes = (length: number) => Uint8Array;

/**
 * Keys this device knows, by salt. Every device normally shares one salt
 * (the first device to turn encryption on picks it), but a key per salt
 * means two devices that set up separately with the same passphrase still sync.
 */
export interface Keyring {
  /** The settings new files are sealed with, or null when this device writes plain files. */
  primary: KdfParams | null;
  /** Base64 key for each salt. */
  keys: Record<string, string>;
  /** The primary key sealed with the recovery key. Goes into every file this device seals. */
  recovery?: WrappedKey;
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('The passphrase does not open this file');
    this.name = 'WrongPassphraseError';
  }
}

export function newKdfParams(random: RandomBytes, cost: Omit<KdfParams, 'salt'> = DEFAULT_KDF): KdfParams {
  return { ...cost, salt: toBase64(random(SALT_BYTES)) };
}

/** The same passphrase typed on two keyboards can differ in Unicode form; this makes them match. */
function normalise(passphrase: string): string {
  try {
    return passphrase.normalize('NFKC');
  } catch {
    return passphrase;
  }
}

export async function deriveKey(passphrase: string, params: KdfParams): Promise<string> {
  const key = await argon2idAsync(utf8Encode(normalise(passphrase)), fromBase64(params.salt), {
    m: params.m,
    t: params.t,
    p: params.p,
    dkLen: KEY_BYTES,
  });
  return toBase64(key);
}

function aad(params: KdfParams): Uint8Array {
  return utf8Encode(`${ENCRYPTED_FORMAT}:1:${params.salt}`);
}

export function seal(text: string, key: string, params: KdfParams, random: RandomBytes, recovery?: WrappedKey): string {
  const nonce = random(NONCE_BYTES);
  const data = xchacha20poly1305(fromBase64(key), nonce, aad(params)).encrypt(utf8Encode(text));
  return JSON.stringify({
    format: ENCRYPTED_FORMAT,
    version: 1,
    kdf: params,
    ...(recovery ? { recovery } : {}),
    nonce: toBase64(nonce),
    data: toBase64(data),
  });
}

export function open(text: string, keyring: Keyring): string {
  const header = readEncryptedHeader(text);
  if (!header) return text;
  const key = keyring.keys[header.kdf.salt];
  if (!key) throw new LockedFileError();
  try {
    const plain = xchacha20poly1305(fromBase64(key), fromBase64(header.nonce), aad(header.kdf)).decrypt(fromBase64(header.data));
    return utf8Decode(plain);
  } catch {
    throw new WrongPassphraseError();
  }
}

/** Seals this device's file when encryption is on, and opens both sealed and plain files from others. */
export function createKeyringCodec(keyring: Keyring, random: RandomBytes): SyncCodec {
  const primary = keyring.primary;
  const primaryKey = primary ? keyring.keys[primary.salt] : undefined;
  return {
    encode: (text) => Promise.resolve(primary && primaryKey ? seal(text, primaryKey, primary, random, keyring.recovery) : text),
    decode: (text) => Promise.resolve(open(text, keyring)),
  };
}

/**
 * Checks a passphrase against the sealed files already in the folder and
 * returns a keyring for it, or throws WrongPassphraseError. With no sealed
 * files yet, it starts a new salt. Files this device already has a key for
 * (`known`) may use another passphrase: that is how a new one is chosen
 * while an older device still seals with the old one.
 */
export async function unlock(
  passphrase: string,
  sealedFiles: string[],
  random: RandomBytes,
  cost: Omit<KdfParams, 'salt'> = DEFAULT_KDF,
  known: Record<string, string> = {},
): Promise<Keyring> {
  const keys: Record<string, string> = {};
  const other = new Set<string>();
  let primary: KdfParams | null = null;
  let recovery: WrappedKey | undefined;
  for (const text of sealedFiles) {
    const header = readEncryptedHeader(text);
    if (!header || other.has(header.kdf.salt)) continue;
    const { salt } = header.kdf;
    if (!keys[salt]) {
      const key = await deriveKey(passphrase, header.kdf);
      if (known[salt] && known[salt] !== key) {
        other.add(salt);
        continue;
      }
      open(text, { primary: null, keys: { [salt]: key } });
      keys[salt] = key;
      primary ??= header.kdf;
    }
    if (primary?.salt === salt) recovery ??= header.recovery;
  }
  if (!primary) {
    primary = newKdfParams(random, cost);
    keys[primary.salt] = await deriveKey(passphrase, primary);
  }
  return { primary, keys, ...(recovery ? { recovery } : {}) };
}

/** Crockford's base 32: no I, L, O or U, so a key copied by hand is hard to misread. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RECOVERY_LETTERS = 32;

/** The recovery key as plain letters, or null when the text can't be one. */
function readRecoveryKey(text: string): string | null {
  const letters = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return letters.length === RECOVERY_LETTERS && [...letters].every((c) => LETTERS.includes(c)) ? letters : null;
}

/** A recovery key is 160 random bits, so a plain hash is enough; nobody can guess through it. */
function wrappingKey(letters: string): Uint8Array {
  return sha256(utf8Encode(`dinpanji-recovery:1:${letters}`));
}

function recoveryAad(params: KdfParams): Uint8Array {
  return utf8Encode(`dinpanji-recovery:1:${params.salt}`);
}

/** Makes a recovery key for the keyring's primary key. The text is shown once and never stored. */
export function addRecoveryKey(keyring: Keyring, random: RandomBytes): { keyring: Keyring; recoveryKey: string } {
  const primary = keyring.primary;
  const key = primary ? keyring.keys[primary.salt] : undefined;
  if (!primary || !key) throw new Error('Encryption is off');
  // 256 divides evenly by 32, so every letter is equally likely.
  const letters = Array.from(random(RECOVERY_LETTERS), (byte) => LETTERS[byte % 32]).join('');
  const nonce = random(NONCE_BYTES);
  const data = xchacha20poly1305(wrappingKey(letters), nonce, recoveryAad(primary)).encrypt(fromBase64(key));
  return {
    keyring: { ...keyring, recovery: { nonce: toBase64(nonce), data: toBase64(data) } },
    recoveryKey: letters.replace(/(.{4})(?=.)/g, '$1-'),
  };
}

/** Opens the sealed files with a recovery key instead of the passphrase, or throws WrongPassphraseError. */
export function unlockWithRecoveryKey(text: string, sealedFiles: string[]): Keyring {
  const letters = readRecoveryKey(text);
  if (!letters) throw new WrongPassphraseError();
  const keys: Record<string, string> = {};
  let first: { primary: KdfParams; recovery: WrappedKey } | undefined;
  for (const file of sealedFiles) {
    const header = readEncryptedHeader(file);
    if (!header?.recovery || keys[header.kdf.salt]) continue;
    try {
      const { nonce, data } = header.recovery;
      const key = toBase64(xchacha20poly1305(wrappingKey(letters), fromBase64(nonce), recoveryAad(header.kdf)).decrypt(fromBase64(data)));
      open(file, { primary: null, keys: { [header.kdf.salt]: key } });
      keys[header.kdf.salt] = key;
      first ??= { primary: header.kdf, recovery: header.recovery };
    } catch {
      // Another device may have made a different recovery key; its own file may still open.
    }
  }
  if (!first) throw new WrongPassphraseError();
  return { ...first, keys };
}
