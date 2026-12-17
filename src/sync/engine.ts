import type { MergeableStore } from 'tinybase';

import { decodeEnvelope, deviceOfFile, encodeEnvelope, fileNameFor, readEncryptedHeader } from './format';
import { plainCodec, type RemoteFile, type SyncCodec, type SyncTransport } from './transport';

export interface SyncResult {
  /** Other devices whose files were read and merged this round. */
  merged: number;
  /** Whether this device's own file was written this round. */
  wrote: boolean;
  /** Files that could not be read, with the reason. Other files still merged. */
  skipped: { name: string; reason: string }[];
  /** Files sealed with a passphrase this device doesn't have, or with a different one. */
  locked: number;
  /** Other devices whose files anyone who can open the folder can read. */
  plain: number;
  /** How many devices have a file, this one included. */
  devices: number;
}

export interface SyncEngine {
  /** Reads what changed on other devices, merges it, then saves this device's file if anything is new. */
  syncOnce(): Promise<SyncResult>;
  /** The raw text of every sealed file in the folder, for checking a passphrase against. */
  sealedFiles(): Promise<string[]>;
}

interface Options {
  store: MergeableStore;
  device: string;
  transport: SyncTransport;
  codec?: SyncCodec;
  now?: () => number;
}

/**
 * The whole sync protocol. Each device's file holds the full merged store, so
 * any one file is enough to restore everything, and merging is the
 * MergeableStore's own conflict-free merge, so order never matters.
 */
export function createSyncEngine({ store, device, transport, codec = plainCodec, now = Date.now }: Options): SyncEngine {
  const ownName = fileNameFor(device);
  const seen = new Map<string, string>();
  /** How each file read so far was found. Kept between rounds, as an unchanged file is not read again. */
  const found = new Map<string, 'locked' | 'plain' | 'sealed'>();
  let ownFile: RemoteFile | undefined;
  let lastWritten: string | undefined;
  let running: Promise<SyncResult> | undefined;

  async function round(): Promise<SyncResult> {
    const files = await transport.list();
    const result: SyncResult = { merged: 0, wrote: false, skipped: [], locked: 0, plain: 0, devices: 0 };
    const devices = new Set<string>([device]);

    for (const file of files) {
      const fileDevice = deviceOfFile(file.name);
      if (fileDevice === null) continue;
      devices.add(fileDevice);
      if (file.name === ownName) {
        // If a crash ever left two copies, keep using the first one listed.
        if (!ownFile || ownFile.id === file.id) ownFile = file;
        if (lastWritten === undefined && seen.get(file.id) !== file.version) {
          // A fresh start on a device that already had a file (data restored after a reinstall).
          await mergeFile(file, result);
        }
        continue;
      }
      if (seen.get(file.id) === file.version) continue;
      await mergeFile(file, result);
    }
    result.devices = devices.size;
    for (const file of files) {
      if (file.name === ownName) continue;
      const how = found.get(file.id);
      if (how === 'locked') result.locked += 1;
      if (how === 'plain') result.plain += 1;
    }

    const hashes = JSON.stringify(store.getMergeableContentHashes());
    if (hashes !== lastWritten || !ownFile) {
      const body = await codec.encode(encodeEnvelope(device, store.getMergeableContent(), now()));
      ownFile = ownFile ? await transport.update(ownFile.id, body) : await transport.create(ownName, body);
      seen.set(ownFile.id, ownFile.version);
      lastWritten = hashes;
      result.wrote = true;
    }
    return result;
  }

  async function mergeFile(file: RemoteFile, result: SyncResult): Promise<void> {
    found.delete(file.id);
    try {
      const text = await transport.read(file.id);
      const { content } = decodeEnvelope(await codec.decode(text));
      store.applyMergeableChanges(content);
      result.merged += 1;
      found.set(file.id, readEncryptedHeader(text) ? 'sealed' : 'plain');
    } catch (error) {
      if (error instanceof Error && (error.name === 'LockedFileError' || error.name === 'WrongPassphraseError')) {
        found.set(file.id, 'locked');
      }
      result.skipped.push({ name: file.name, reason: error instanceof Error ? error.message : String(error) });
    }
    // Remember the version even when it failed, so one broken file is not retried every few seconds.
    seen.set(file.id, file.version);
  }

  return {
    async sealedFiles() {
      const files = (await transport.list()).filter((file) => deviceOfFile(file.name) !== null);
      const texts = await Promise.all(files.map((file) => transport.read(file.id)));
      return texts.filter((text) => readEncryptedHeader(text) !== null);
    },
    syncOnce() {
      // Never run two rounds at once; a second caller shares the round in progress.
      running ??= round().finally(() => {
        running = undefined;
      });
      return running;
    },
  };
}
