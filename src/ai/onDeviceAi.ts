/**
 * The phone's own language model, for the experimental AI switch. Only
 * Android has it so far (see onDeviceAi.android.ts); elsewhere it is simply
 * unavailable and the app uses its own sentences.
 */
export type AiStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export async function aiStatus(): Promise<AiStatus> {
  return 'unavailable';
}

export async function downloadAi(): Promise<boolean> {
  return false;
}

export async function generate(_prompt: string): Promise<string | null> {
  return null;
}
