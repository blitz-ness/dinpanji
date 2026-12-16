# 13. A release check instead of over-the-air updates

Date: 2026-12-13. Status: accepted.

## Context

Beta testers install the Android app as an APK from the project's releases page, so they don't hear about a new build unless someone tells them. Expo's over-the-air updates would push new app code to phones directly, but they need an update server: Expo's hosted service, with an account and a monthly limit, or one of our own. GitHub Pages can't serve them, because the update protocol needs response headers that static hosting doesn't set. Dinpanji runs no server (ADR 2).

## Decision

The Android app checks the releases page itself. Once a day, at most, it asks GitHub's public API for the project's releases (`GET /repos/blitz-ness/dinpanji/releases`) and takes the newest one that is published and carries an APK. When that release's version is higher than the installed one, or the same version with a higher build number (from the APK's name, `dinpanji-<build>.apk`), the Today screen shows a card with Download, which opens the release page, and Not now, which hides that release until a newer one comes.

- Only this project's own release pages are ever opened.
- A check that fails is tried again on the next launch; one that succeeds waits until the next day.
- Settings turns the daily check off, and has a Check now button that asks right away, whatever the day's limit or the switch says (since 0.2.0; the switch was under Help and feedback before). The privacy policy says what the request holds: nothing about the person or their data.
- The web app doesn't check, because it is always the newest version.

## Trade-offs

- Testers still download and install each APK themselves; the app only tells them it is there.
- GitHub allows 60 API requests an hour from one IP address without a sign-in, which a daily check stays far below.
- Over-the-air updates can come later, if the beta shows that fixes need to reach phones faster than an APK can.
