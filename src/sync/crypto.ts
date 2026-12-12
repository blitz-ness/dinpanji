import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';

import { fromBase64, toBase64, utf8Decode, utf8Encode } from './base64';
import { ENCRYPTED_FORMAT, LockedFileError, readEncryptedHeader, type KdfParams } from './format';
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

export function seal(text: string, key: string, params: KdfParams, random: RandomBytes): string {
  const nonce = random(NONCE_BYTES);
  const data = xchacha20poly1305(fromBase64(key), nonce, aad(params)).encrypt(utf8Encode(text));
  return JSON.stringify({
    format: ENCRYPTED_FORMAT,
    version: 1,
    kdf: params,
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
    encode: (text) => Promise.resolve(primary && primaryKey ? seal(text, primaryKey, primary, random) : text),
    decode: (text) => Promise.resolve(open(text, keyring)),
  };
}

/**
 * Checks a passphrase against the sealed files already in the folder and
 * returns a keyring for it, or throws WrongPassphraseError. With no sealed
 * files yet, it starts a new salt.
 */
export async function unlock(
  passphrase: string,
  sealedFiles: string[],
  random: RandomBytes,
  cost: Omit<KdfParams, 'salt'> = DEFAULT_KDF,
): Promise<Keyring> {
  const keys: Record<string, string> = {};
  let primary: KdfParams | null = null;
  for (const text of sealedFiles) {
    const header = readEncryptedHeader(text);
    if (!header || keys[header.kdf.salt]) continue;
    const key = await deriveKey(passphrase, header.kdf);
    keys[header.kdf.salt] = key;
    open(text, { primary: null, keys });
    primary ??= header.kdf;
  }
  if (!primary) {
    primary = newKdfParams(random, cost);
    keys[primary.salt] = await deriveKey(passphrase, primary);
  }
  return { primary, keys };
}
