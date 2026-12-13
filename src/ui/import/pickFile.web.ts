import { getDocumentAsync } from 'expo-document-picker';

/** A file the person chose, as bytes, or null when they closed the picker. */
export async function pickFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const result = await getDocumentAsync({ type: '*/*', multiple: false, base64: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset?.file) return null;
  return { name: asset.name, bytes: new Uint8Array(await asset.file.arrayBuffer()) };
}
