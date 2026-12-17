# 55. Rename the app to Sirel

Date: 2026-12-16. Status: accepted.

## Context

The app began as Dinpanji (দিনপঞ্জি, "diary"), a habit tracker. It now also
reads health data, work load and computer time, so a name tied to a diary no
longer fits. The maintainer chose Sirel: short, easy to say in English and
Bangla, and not taken by another app on Google Play when checked on
2026-12-16. The repository is renamed to match (blitz-ness/sirel).

## Decision

Everything a person reads says Sirel, in Bangla সিরেল: the app's name on
phones and the web, the home screen widget, permission texts, every string,
the computer app's window, tray and installer, export file names
(sirel-2026-12-16.json), APK and release names, and the guides.

What identifies the app and its data to machines stays as it was, so that
nobody loses data and existing installs keep updating:

- The Android package and iOS bundle id `app.dinpanji`, the desktop
  identifier `app.dinpanji.desktop` and its keychain service (changed to
  `app.sirel` before the first release: see
  [0056](0056-app-id-sirel.md)), the
  `dinpanji` link scheme and the native module names.
- The on-device database (`dinpanji.db`), the Drive tag that finds the sync
  folder (`appProperties.dinpanji`), sync, snapshot and export format names
  (`dinpanji-sync`, `dinpanji-export` and the rest) and device file names.
  New sync folders are named Sirel; an existing Dinpanji folder is still
  found by its tag.
- Build variables (`DINPANJI_*`) and secret names, which are already set.
  (Update, 17 December 2026: the build variables are now `SIREL_*`, and the
  desktop Google ones `GOOGLE_DESKTOP_*`. None had been
  set outside the workflows. The Android secrets never had the old name.)

The update check reads both `sirel-N.apk` and `dinpanji-N.apk`, and its
release links follow the repository's new name.

## Consequences

Changing the package id later would make a separate app with no data, so it
should happen only before the first Play Store release, if at all. GitHub
sends the old repository address to the new one, so older builds still find
updates and issues. The web app's address moves to /sirel with the
repository's name.
