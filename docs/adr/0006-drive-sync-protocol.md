# 6. Drive sync protocol and sign-in

Date: 2026-12-12. Status: accepted. Builds on ADR 2.

## Decision

**Files.** Every device writes one file, `dinpanji-device-<device id>.json`, holding the device's whole MergeableStore content (`getMergeableContent()`), inside a `Dinpanji` folder in the person's Drive. Files and the folder carry the app property `dinpanji=sync`, so they are found even if renamed or moved. If two devices create the folder at the same moment, everyone writes into the oldest one and still reads files from both.

**Rounds.** A round lists the sync files, reads each file whose Drive `version` changed since the last round, merges it with `applyMergeableChanges`, then writes this device's file only if the store's content hashes changed. Because every file holds the full merged data, any single file can restore everything, and two devices settle after one exchange instead of writing back and forth. A damaged or foreign file is skipped and not retried until it changes.

**Deletions.** TinyBase marks deleted cells and rows with `undefined`, which plain JSON would turn into `null` (a real value). The file format writes it as `￼` and turns it back on reading, as TinyBase's own persisters do. The property test that runs random edits and syncs on two to four simulated devices found this; without it, deleted rows came back as empty cells.

**When.** While the app is open: once on start, every 15 seconds, 2 seconds after a local change, and when the app returns to the front. Failures back off (15 s, 30 s, 60 s … up to 5 minutes).

**Sign-in.** Google OAuth with the `drive.file` scope only. Phones use the installed-app code flow with PKCE (expo-auth-session) and keep the refresh token in the system keystore (expo-secure-store), refreshing the access token a minute before it expires. The web uses Google's browser token flow with a plain redirect: tokens last about an hour and live in sessionStorage, so browsers sign in again more often. Client ids come from `EXPO_PUBLIC_GOOGLE_*` build variables; see `docs/google-sign-in.md`.

## Trade-offs

- Each file grows with the whole history of the store, including deletion markers. A later compaction pass can trim old markers once every device has seen them.
- Polling costs one Drive list call every 15 seconds per open device, well within Drive's free quota.
- Encryption (ADR 2) plugs in as a codec around the file text and comes in a following change.
