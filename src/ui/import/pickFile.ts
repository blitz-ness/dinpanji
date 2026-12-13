import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';

/** A file the person chose, as bytes, or null when they closed the picker. */
export async function pickFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  try {
    return { name: asset.name, bytes: new Uint8Array(await file.arrayBuffer()) };
  } finally {
    // The picker copied the file into the cache; it isn't needed once read.
    try {
      file.delete();
    } catch {
      // Already gone.
    }
  }
}
