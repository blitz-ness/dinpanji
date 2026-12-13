import { requireOptionalNativeModule } from 'expo';

import type { AiStatus } from './onDeviceAi';

export type { AiStatus } from './onDeviceAi';

interface Native {
  status(): Promise<AiStatus>;
  download(): Promise<boolean>;
  generate(prompt: string): Promise<string | null>;
}

const native = requireOptionalNativeModule<Native>('DinpanjiOnDeviceAi');

export async function aiStatus(): Promise<AiStatus> {
  return native ? native.status() : 'unavailable';
}

export async function downloadAi(): Promise<boolean> {
  return native ? native.download() : false;
}

export async function generate(prompt: string): Promise<string | null> {
  return native ? native.generate(prompt) : null;
}
