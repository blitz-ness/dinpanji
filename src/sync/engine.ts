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
  /** This device's own file is one of them. Nothing is written until it opens. */
  ownLocked: boolean;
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
  /** Lets the next round replace this device's own locked file, for someone who can no longer open it. */
  startOver(): void;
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
    const result: SyncResult = { merged: 0, wrote: false, skipped: [], locked: 0, ownLocked: false, plain: 0, devices: 0 };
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
          await mergeFile(file, result, true);
        }
        continue;
      }
      if (seen.get(file.id) === file.version) continue;
      await mergeFile(file, result);
    }
    result.devices = devices.size;
    for (const file of files) {
      const how = found.get(file.id);
      if (how === 'locked') result.locked += 1;
      if (how === 'plain' && file.name !== ownName) result.plain += 1;
    }

    // Writing now would put everything in the sealed file back in the open, or lose what only it holds.
    result.ownLocked = ownFile !== undefined && found.get(ownFile.id) === 'locked';
    if (result.ownLocked) return result;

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

  async function mergeFile(file: RemoteFile, result: SyncResult, own = false): Promise<void> {
    const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));
    let text: string;
    try {
      text = await transport.read(file.id);
    } catch (error) {
      // Not read, so not seen either: the next round tries again. Its own file has to be read before it is replaced.
      if (own) throw error;
      result.skipped.push({ name: file.name, reason: reason(error) });
      return;
    }
    found.delete(file.id);
    try {
      const { content } = decodeEnvelope(await codec.decode(text));
      store.applyMergeableChanges(content);
      result.merged += 1;
      found.set(file.id, readEncryptedHeader(text) ? 'sealed' : 'plain');
    } catch (error) {
      if (error instanceof Error && (error.name === 'LockedFileError' || error.name === 'WrongPassphraseError')) {
        found.set(file.id, 'locked');
      }
      result.skipped.push({ name: file.name, reason: reason(error) });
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
    startOver() {
      if (ownFile) found.delete(ownFile.id);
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
