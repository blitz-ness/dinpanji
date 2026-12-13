# 20. Apple Health on iPhone

Date: 2026-12-13. Status: accepted.

## Context

ADR 18 lets a count habit fill in from steps and a minutes habit from exercise minutes on Android, through Health Connect. On iPhone the same numbers live in Apple Health (HealthKit). The habit side is already done: a habit stores `health: 'steps' | 'exercise'`, and readings become one shared check-in per day with the device name `health`. Only the reading needed an iPhone version.

## Decision

- **Library.** `@kingstinct/react-native-healthkit` 16.2.0, pinned, with `react-native-nitro-modules` 0.37.2. It is the maintained HealthKit library for the new React Native architecture and ships an Expo config plugin. The plugin is set to read only (`NSHealthUpdateUsageDescription: false`) and without background delivery, so the app asks for nothing it doesn't use.
- **iPhone only.** The code is in `src/health/healthConnect.ios.ts`, which Metro picks only for iOS. A root `react-native.config.js` keeps Nitro modules out of the Android build, so the APK is built as before. The iOS bundle identifier is set to `app.dinpanji`, matching the Android package.
- **Steps** come from Apple Health's daily sum, which removes double counting between an iPhone and an Apple Watch.
- **Exercise minutes** are the larger of the exercise ring's minutes and the time covered by workouts that day. The ring needs an Apple Watch; a workout app on the phone alone still records workouts. Overlapping workouts count once (`coveredMinutes` in `src/core/health/health.ts`).
- **A 0 never clears a row on iPhone.** Apple Health doesn't tell an app whether it may read: a refusal looks like a day with no data. So on iPhone a reading of 0 leaves the day's health check-in alone (`keepOnZero`), and "granted" means the person has been asked. Without this, an iPhone without access would wipe what an Android phone on the same sync filled in.
- **Same screens.** The toggle, hints and detail note are the same as on Android, worded for Apple Health in English and Bangla (the `appleHealth` i18n block). The detail screen's button opens the Health app.

## Trade-offs

- If someone turns off access, the app can't tell them; the linked hint says to check the Health app if nothing shows up.
- A day whose true total drops to 0 (for example, after deleting a workout) keeps its old number on iPhone.
- Installing on a real iPhone needs an Apple Developer Program membership to sign the app with its entitlements (HealthKit, notifications and the widget's app group). CI builds only Android and the web, so the iPhone code is checked by type checking, a JavaScript bundle for iOS and a prebuild that shows the HealthKit entitlement, not by running it on a phone.
