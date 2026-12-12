import { LockedFileError, readEncryptedHeader } from './format';

/**
 * What the sync engine needs from a place to keep files. Google Drive is the
 * real one; tests use the in-memory one in memoryTransport.ts.
 */
export interface RemoteFile {
  id: string;
  name: string;
  /** Changes every time the file's content changes. */
  version: string;
}

export interface SyncTransport {
  /** Every sync file, from every device. */
  list(): Promise<RemoteFile[]>;
  read(id: string): Promise<string>;
  create(name: string, body: string): Promise<RemoteFile>;
  update(id: string, body: string): Promise<RemoteFile>;
}

/** Turns file text into something unreadable on the way out and back on the way in (used for encryption). */
export interface SyncCodec {
  encode(text: string): Promise<string>;
  decode(text: string): Promise<string>;
}

/** No encryption: writes plain files, and reports sealed files from other devices as locked. */
export const plainCodec: SyncCodec = {
  encode: (text) => Promise.resolve(text),
  decode: (text) => (readEncryptedHeader(text) ? Promise.reject(new LockedFileError()) : Promise.resolve(text)),
};
