/** Web version of photo.ts: a small square copy, kept in this browser as a data address, which is also its ref. */
import { getDocumentAsync } from 'expo-document-picker';

const SIZE = 256;

async function shrink(blob: Blob): Promise<string> {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  const scale = SIZE / Math.min(image.width, image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  // JPEG has no see-through parts; they would turn black.
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function photoUri(ref: string): string {
  return ref;
}

export async function pickPhoto(): Promise<string | null> {
  const result = await getDocumentAsync({ type: 'image/*', multiple: false, base64: false });
  const file = result.canceled ? undefined : result.assets[0]?.file;
  return file ? shrink(file) : null;
}

export async function downloadPhoto(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Photo: ${response.status}`);
  return shrink(await response.blob());
}

/** The photo is its ref, so it goes when the ref does. */
export function deletePhoto(_ref: string): void {}
