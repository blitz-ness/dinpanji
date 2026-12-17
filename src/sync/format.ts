import type { MergeableContent } from 'tinybase';

/** Every device file is named after its device, so a device only ever writes its own. */
export const FILE_PREFIX = 'dinpanji-device-';
export const FILE_SUFFIX = '.json';
export const FORMAT = 'dinpanji-sync';
export const FORMAT_VERSION = 1;
export const ENCRYPTED_FORMAT = 'dinpanji-encrypted';

/** Argon2id settings stored in every sealed file, so any device with the passphrase can rebuild the key. */
export interface KdfParams {
  salt: string;
  m: number;
  t: number;
  p: number;
}

/** The file's key, sealed with the recovery key. Only whoever holds that can open it. */
export interface WrappedKey {
  nonce: string;
  data: string;
}

export interface EncryptedHeader {
  kdf: KdfParams;
  /** Missing in files from 0.2.0 and earlier, and when no recovery key was made. */
  recovery?: WrappedKey;
  nonce: string;
  data: string;
}

/** A sealed file this device has no key for. */
export class LockedFileError extends Error {
  constructor() {
    super('This file is encrypted with a passphrase');
    this.name = 'LockedFileError';
  }
}

/** The parts of a sealed file, or null when the text is not one. */
export function readEncryptedHeader(text: string): EncryptedHeader | null {
  if (!text.includes(ENCRYPTED_FORMAT)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const file = parsed as {
    format?: unknown;
    kdf?: Partial<KdfParams>;
    nonce?: unknown;
    data?: unknown;
    recovery?: Partial<WrappedKey>;
  };
  if (file?.format !== ENCRYPTED_FORMAT) return null;
  const kdf = file.kdf;
  if (
    typeof kdf?.salt !== 'string' ||
    typeof kdf.m !== 'number' ||
    typeof kdf.t !== 'number' ||
    typeof kdf.p !== 'number' ||
    typeof file.nonce !== 'string' ||
    typeof file.data !== 'string'
  ) {
    throw new SyncFormatError('damaged encrypted file');
  }
  const recovery = file.recovery;
  return {
    kdf: { salt: kdf.salt, m: kdf.m, t: kdf.t, p: kdf.p },
    // A damaged one is left out: the passphrase still opens the file.
    ...(typeof recovery?.nonce === 'string' && typeof recovery.data === 'string'
      ? { recovery: { nonce: recovery.nonce, data: recovery.data } }
      : {}),
    nonce: file.nonce,
    data: file.data,
  };
}

export function fileNameFor(device: string): string {
  return `${FILE_PREFIX}${device}${FILE_SUFFIX}`;
}

/** The device id in a sync file's name, or null when the file is not one of ours. */
export function deviceOfFile(name: string): string | null {
  if (!name.startsWith(FILE_PREFIX) || !name.endsWith(FILE_SUFFIX)) return null;
  const device = name.slice(FILE_PREFIX.length, -FILE_SUFFIX.length);
  return /^[\w-]{1,64}$/.test(device) ? device : null;
}

interface Envelope {
  format: typeof FORMAT;
  version: number;
  device: string;
  savedAt: number;
  content: MergeableContent;
}

/**
 * TinyBase marks a deleted cell or row with `undefined`, which plain JSON
 * turns into `null` (a real value). Like TinyBase's own persisters, this
 * writes it as a reserved character and turns it back on the way in, so a
 * deletion on one device stays a deletion on the others.
 */
const UNDEFINED = '\uFFFC';

function restoreUndefined(value: unknown): unknown {
  if (value === UNDEFINED) return undefined;
  if (Array.isArray(value)) return value.map(restoreUndefined);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, restoreUndefined(inner)]));
  }
  return value;
}

export function encodeEnvelope(device: string, content: MergeableContent, savedAt: number): string {
  const envelope: Envelope = {
    format: FORMAT,
    version: FORMAT_VERSION,
    device,
    savedAt,
    content,
  };
  return JSON.stringify(envelope, (_key, value: unknown) => (value === undefined ? UNDEFINED : value));
}

export class SyncFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SyncFormatError';
  }
}

function isStamp(value: unknown): value is [unknown, string, ...unknown[]] {
  return Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string';
}

/**
 * Reads a device file and checks its shape before anything touches the store,
 * so a damaged or foreign file is skipped instead of corrupting local data.
 */
export function decodeEnvelope(text: string): {
  device: string;
  content: MergeableContent;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SyncFormatError('not JSON');
  }
  if (typeof parsed !== 'object' || parsed === null) throw new SyncFormatError('not an object');
  const envelope = parsed as Partial<Envelope>;
  if (envelope.format !== FORMAT) throw new SyncFormatError('not a Dinpanji sync file');
  if (typeof envelope.version !== 'number' || envelope.version > FORMAT_VERSION) {
    throw new SyncFormatError('made by a newer version of the app');
  }
  if (typeof envelope.device !== 'string') throw new SyncFormatError('no device');
  const content = restoreUndefined(envelope.content);
  if (!Array.isArray(content) || content.length !== 2 || !isStamp(content[0]) || !isStamp(content[1])) {
    throw new SyncFormatError('content has the wrong shape');
  }
  const [tables, values] = content;
  if (typeof tables[0] !== 'object' || tables[0] === null || typeof values[0] !== 'object' || values[0] === null) {
    throw new SyncFormatError('content has the wrong shape');
  }
  return { device: envelope.device, content: content as MergeableContent };
}
