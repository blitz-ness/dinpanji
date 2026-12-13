/**
 * Turns the bytes of a chosen file into text files to read. A zip file, such
 * as Loop Habit Tracker's export, is opened and its CSV and JSON files are
 * taken out; anything else in it is left alone.
 */
import { strFromU8, unzipSync } from 'fflate';

import type { ImportFile } from './types';

/** The largest single file read, and the most read from one zip file, after unpacking. */
export const MAX_FILE_BYTES = 30 * 1024 * 1024;
export const MAX_ZIP_BYTES = 60 * 1024 * 1024;

function isZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export function filesFromBytes(name: string, bytes: Uint8Array): ImportFile[] | 'tooBig' {
  if (!isZip(bytes)) {
    if (bytes.length > MAX_FILE_BYTES) return 'tooBig';
    return [{ name, text: strFromU8(bytes) }];
  }
  let total = 0;
  let tooBig = false;
  const unzipped = unzipSync(bytes, {
    filter: (file) => {
      if (!/\.(csv|json)$/i.test(file.name) || file.name.startsWith('__MACOSX/')) return false;
      total += file.originalSize;
      if (file.originalSize > MAX_FILE_BYTES || total > MAX_ZIP_BYTES) tooBig = true;
      return !tooBig;
    },
  });
  if (tooBig) return 'tooBig';
  const files: ImportFile[] = [];
  let read = 0;
  for (const [path, data] of Object.entries(unzipped)) {
    read += data.length;
    if (read > MAX_ZIP_BYTES) return 'tooBig';
    files.push({ name: path, text: strFromU8(data) });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}
