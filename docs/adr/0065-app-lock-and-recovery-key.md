# 65. App lock and recovery key

Date: 2026-12-17. Status: accepted. Builds on ADR 7.

## Context

People asked to protect the app with a PIN, a password or a fingerprint. These guard against different things. Sync files in Drive can be copied and guessed at offline, without limit, so six digits are no protection there, and a fingerprint can't be turned into a key that another device could use. Someone holding the unlocked phone is a different problem, and there a PIN or fingerprint is the right tool. ADR 7 also left a forgotten passphrase with no way back.

## Decision

**Two separate things.** The passphrase stays the only secret people choose for Drive. The PIN and fingerprint only lock the app on one phone.

**App lock.** Phones only. A 6-digit PIN, stored as a salted SHA-256 hash in the keychain or keystore; the fingerprint or face is an addition to it, never alone, and only sensors the system rates as strong count. The app asks at every start and after a minute in the background. The time away is kept outside the pages, because Android can close the screen while the app keeps running. From the fifth wrong PIN each try waits: 30 seconds, 1, 5, then 15 minutes. A try is counted before it is compared, so closing the app doesn't win a free one. The pages stay mounted but hidden while locked, so nothing half-typed is lost.

**App switcher.** While the lock is on, the picture in the app switcher is blank. iOS gets a plain cover drawn over the app. Android takes its picture too early for that, so a small native module (`modules/app-cover`) tells it not to take one; on Android 12 and older the only way to do that also blocks screenshots.

**Forgotten PIN.** The phone's own screen lock turns the app lock off. Anyone can add a screen lock to a phone that has none, so the app lock needs one before it can be turned on, and each time it opens the app notes whether the phone still has it. A screen lock added while the app was locked doesn't count. Without this way back, forgetting it would mean reinstalling and losing anything not synced. The same path covers a backup restored on a new phone, where the setting comes back and the PIN does not. If the PIN is gone and the phone has no screen lock either, the app opens: there is nothing left to check, and locking people out of their own data is worse.

**Recovery key.** 160 random bits, shown once as 32 letters (Crockford's base 32) when encryption is turned on. The sync key is sealed with it (XChaCha20-Poly1305, its own associated data with the salt) and travels in each sealed file's header as `recovery`. A plain SHA-256 is enough to turn it into a key because it can't be guessed. The file version stays 1: version 0.2.0 ignores the field and still opens the files.

**Turning encryption off** still works one device at a time. An encrypted device now says when another one writes plain files. It never follows on its own, because a plain file in Drive could be put there by anyone with access, and that must not switch encryption off.

**A new passphrase.** Turning encryption on while the only sealed files are ones this device can already open starts a new salt. The other devices then ask for the new passphrase.

## Trade-offs

- The app lock doesn't encrypt the database on the phone. The system's own storage encryption does that. It also doesn't hide habit names in notifications or the widget.
- Anyone who knows the phone's screen lock can turn the app lock off.
- If the screen lock is taken off after the app was last open, and someone else adds a new one before the app sees it missing, theirs still counts.
- Moving the phone's clock forward skips a wait.
- No lock on the web: the browser's own tools can read a page's storage, so a PIN there would only look safe.
- Making a new recovery key doesn't cancel an older one that is still in another device's file. Turning encryption off and on with a new passphrase does, for files written from then on; Drive may keep older revisions for 30 days.
- Whoever has the recovery key and access to the Drive can read the data.
