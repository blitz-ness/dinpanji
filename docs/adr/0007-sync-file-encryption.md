# 7. Sync file encryption

Date: 2026-12-12. Status: accepted. ADR 65 adds a recovery key and a way to choose a new passphrase.

## Context

ADR 2 promised optional encryption of the sync files in Drive. Anyone who can open the person's Drive (or Google itself) can read plain files. The encryption must work with no server, survive a device that hasn't been given the passphrase yet, and never cost data.

## Decision

**Library.** `@noble/ciphers` (XChaCha20-Poly1305) and `@noble/hashes` (Argon2id) instead of libsodium as ADR 2 named. Both are audited, pure TypeScript and dependency-free, so they run the same on Hermes, browsers and Node with no native module or WebAssembly. Base64 and UTF-8 are written by hand in `src/sync/base64.ts` because Hermes lacks `atob` and, in older builds, `TextDecoder`.

**Key.** Argon2id with OWASP's setting (19 MiB, 2 passes, 1 lane) turns the passphrase (Unicode NFKC-normalised) and a 16-byte random salt into a 32-byte key. It takes a few seconds on a phone, once per device; the key is then kept in the system keystore (`syncKeyring` in expo-secure-store; sessionStorage on the web), never in Drive and never synced.

**File.** A sealed file is JSON: `{"format":"dinpanji-encrypted","version":1,"kdf":{"salt","m","t","p"},"nonce","data"}`. `data` is the plain sync file (ADR 6) sealed with a fresh 24-byte random nonce; the associated data `dinpanji-encrypted:1:<salt>` binds the salt to the ciphertext. The KDF settings travel in the file, so a later change of cost still opens old files.

**Joining.** The first device to turn encryption on picks the salt. When another device enters the passphrase, it is checked against every sealed file already in the folder, so a typo is caught before anything is written, and the device adopts the existing salt. The keyring keeps a key per salt, so two devices that set up separately with the same passphrase still sync.

**Devices without the key.** Plain devices keep reading plain files and count sealed ones as locked; Settings then asks for the passphrase. Nothing is deleted or overwritten on another device's file. An encrypted device still reads plain files, so turning encryption on one device at a time never stops sync.

**Turning it off.** The device writes plain files again and keeps its keys, so files that other devices still seal remain readable. Stopping sync forgets the keys.

**Bundle.** The encryption code is loaded with `import()` the first time a passphrase is used, so it is not part of the web app's first load. The CI size check now measures what DESIGN.md asks for, the scripts each exported page loads first, and reports the total of all chunks beside it.

## Trade-offs

- A forgotten passphrase cannot be recovered. The data stays on each device; only the Drive copies are unreadable, and they can be replaced by turning encryption off and on with a new passphrase on every device.
- Changing the passphrase was not offered at first. ADR 65 adds it.
- Corrected by ADR 65: a device never writes a plain file over its own sealed one. A device that reinstalls without the passphrase writes a plain file of its own (small, and only its new data) until the passphrase is entered. Drive may keep older revisions of a file for 30 days.
- File names, sizes and times stay visible; only the content is hidden.
