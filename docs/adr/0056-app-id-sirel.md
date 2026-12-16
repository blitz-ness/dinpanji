# 56. The app's id becomes app.sirel

Date: 2026-12-16

## Status

Accepted. Changes one point of [0055](0055-rename-to-sirel.md).

## Context

0055 kept the app's machine ids (`app.dinpanji`) so existing installs would
keep updating. Before the first release, two things changed that:

- The first release is signed with Sirel's own key instead of the shared
  debug key, so every test install has to be removed and installed again
  anyway ([releasing.md](../releasing.md)).
- Google Play never lets a published app change its package name. After the
  first release on Play, `app.dinpanji` would be permanent.

## Decision

- The Android package and the iOS bundle id are `app.sirel`. The sign-in
  return address follows it: `app.sirel:/oauthredirect`, so the scheme list
  in `app.json` has `app.sirel` in place of `app.dinpanji`.
- The computer app's identifier is `app.sirel.desktop`. Its data folder is
  named after the identifier, so on the first start the old
  `app.dinpanji.desktop` folder is moved to the new name. Keychain secrets
  are read from the new service first and, if only found under the old one,
  moved across on first read. Nobody on a computer has to sign in again.
- Everything else from 0055 stays: the `dinpanji` link scheme, native module
  names, the database and sync names, the Drive tag and the build variables.

## Consequences

- On phones the new app installs beside an older test build rather than over
  it. People move their data with export and import, or with Drive sync,
  then remove the old build.
- Google sign-in needs OAuth clients made for `app.sirel` (Android, and iOS
  when there is an iPhone build). Clients for `app.dinpanji` stop matching.
