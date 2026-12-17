import type { SyncCodec } from '@/sync';
import type { Keyring } from '@/sync/crypto';

import { randomBytes } from './random';

/**
 * The encryption code (Argon2id and XChaCha20-Poly1305) is loaded only when
 * someone uses a passphrase, so it stays out of the web app's first load.
 */
const loadCrypto = () => import('@/sync/crypto');

export function keyringCodec(keyring: Keyring): SyncCodec {
  const codec = loadCrypto().then((crypto) => crypto.createKeyringCodec(keyring, randomBytes));
  // Mark as handled here; the error still reaches encode and decode below.
  codec.catch(() => undefined);
  return {
    encode: async (text) => (await codec).encode(text),
    decode: async (text) => (await codec).decode(text),
  };
}

/** Opens the sealed files with what was typed; `known` are the keys this device already has. */
export async function unlockWith(
  kind: 'passphrase' | 'recoveryKey',
  text: string,
  sealedFiles: string[],
  known: Record<string, string> = {},
): Promise<Keyring | 'wrong'> {
  const crypto = await loadCrypto();
  try {
    return kind === 'recoveryKey'
      ? crypto.unlockWithRecoveryKey(text, sealedFiles)
      : await crypto.unlock(text, sealedFiles, randomBytes, crypto.DEFAULT_KDF, known);
  } catch (error) {
    if (error instanceof crypto.WrongPassphraseError) return 'wrong';
    throw error;
  }
}

export async function withRecoveryKey(keyring: Keyring): Promise<{ keyring: Keyring; recoveryKey: string }> {
  return (await loadCrypto()).addRecoveryKey(keyring, randomBytes);
}
