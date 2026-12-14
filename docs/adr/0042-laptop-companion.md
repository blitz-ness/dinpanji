# 42. A laptop companion that joins sync as one more device

Date: 2026-12-14. Status: accepted.

## Context

Late nights at a laptop are as much a sleep and strain signal as late nights on
a phone, but the phone app can't see the laptop. The app has no server, so
the laptop can't report anywhere else. It has to run on Windows, Mac and
Linux.

## Decision

- **Tauri v2, not Electron.** One Rust core with the system's own web view
  gives an installer of a few megabytes on all three systems, and Rust is a
  natural place for the system calls. The window is plain TypeScript with Vite,
  with no framework.
- **One more sync device.** The companion holds a full merged copy of the
  store in memory, like a phone, and syncs through the same `src/sync` engine
  and Drive transport with its own device file. It writes one table,
  `computerUse`, one row per computer and day (`device|day`): minutes in use,
  minutes from 23:00 to 04:00, and the longest stretch with no break of five
  minutes or more. The phone folds those rows into its daily signals, and the
  combined late-night minutes are the larger of phone and computer
  (`src/core/computer/computer.ts`).
- **Never what is on screen.** Rust samples idle time every 30 seconds (under
  two minutes counts as in use) and keeps start and end times only. A sleeping
  laptop isn't counted, since each sample covers at most the time since the
  one before.
- **Sign-in in the system browser.** Desktop OAuth with PKCE and a loopback
  listener on 127.0.0.1, done in Rust because Google requires a desktop
  client's secret at the token step. The page never sees the refresh token;
  it asks Rust for a fresh access token. Tokens and the sync keyring live in
  the system keychain, with a private file as the fallback on Linux.
- **Never a plain copy next to sealed files.** Without a passphrase, the
  companion refuses to write as soon as it reads a sealed file, so turning on
  encryption on the phone can't leave a readable copy behind.
- **Built on GitHub.** A matrix workflow builds unsigned installers on all
  three systems; tags add them to the draft release.

## Trade-offs

- Unsigned builds warn on first open on Windows and macOS. Signing needs paid
  certificates and is left for later.
- Linux has no single idle interface: GNOME, X11 and KDE are covered; other
  Wayland desktops may report nothing, and the window says so.
- A laptop holds a full copy of the person's data in memory while running,
  the same trust level as a phone.
