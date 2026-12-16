/** Phones keep the person's photos as files in the app's own folder; a photo's ref is its file name. */
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';

// A fresh name each time: an image view would keep showing the old photo under a reused one. The ending only marks it as a picture; the format is read from the file.
const fresh = () => new File(Paths.document, `avatar-${Date.now()}.jpg`);

/** The folder's address can change with an app update, so only the name is stored. */
export function photoUri(ref: string): string {
  return new File(Paths.document, ref).uri;
}

/** Lets the person pick a picture and keeps a copy. Null when they closed the picker. */
export async function pickPhoto(): Promise<string | null> {
  const result = await getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const picked = new File(asset.uri);
  const kept = fresh();
  await picked.move(kept);
  return kept.name;
}

export async function downloadPhoto(url: string): Promise<string> {
  return (await File.downloadFileAsync(url, fresh(), { idempotent: true })).name;
}

export function deletePhoto(ref: string): void {
  try {
    new File(Paths.document, ref).delete();
  } catch {
    // Already gone.
  }
}
