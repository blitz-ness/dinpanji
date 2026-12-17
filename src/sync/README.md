# Sync

Google Drive sync, with no server. See
[ADR 2](../../docs/adr/0002-local-first-sync-through-google-drive.md) for why and
[ADR 6](../../docs/adr/0006-drive-sync-protocol.md) for how, and
[ADR 7](../../docs/adr/0007-sync-file-encryption.md) for the optional encryption.
Daily snapshots are in [ADR 8](../../docs/adr/0008-daily-snapshots.md).

| File | Does |
| --- | --- |
| `format.ts` | Device file names and the file format, with checks before anything is merged |
| `engine.ts` | One sync round: read what changed, merge, write this device's file |
| `loop.ts` | When rounds run: on start, every 15 s, after local changes, slower while offline |
| `drive.ts` | Google Drive REST calls with plain `fetch` |
| `tokens.ts` | Keeps a fresh Google access token |
| `config.ts` | Reads the Google client ids set at build time |
| `crypto.ts` | Optional passphrase encryption of sync files (Argon2id key, XChaCha20-Poly1305) and its recovery key |
| `snapshots.ts` | Daily copies of the data on each device, the last 14 days, and restoring one |
| `base64.ts` | Base64 and UTF-8 that work the same on Hermes, browsers and Node |
| `memoryTransport.ts` | An in-memory folder for tests |

Everything here is plain TypeScript with no React or platform imports. The
React side lives in `src/store/SyncProvider.tsx` and `src/ui/sync/`.

Code here keeps at least 90% test coverage (`npm test` enforces it), and the
engine has a property test: random edits and syncs on several simulated
devices must always end with every device holding the same data.
