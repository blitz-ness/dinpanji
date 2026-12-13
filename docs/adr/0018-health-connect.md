# 18. Health Connect on Android

Date: 2026-12-13. Status: accepted.

## Context

Walking and exercise habits are tedious to log by hand when the phone already counts them. On Android, Health Connect gathers steps and workouts from the phone and from apps such as Google Fit, Samsung Health and fitness watches, and lets an app read them with the person's permission. Dinpanji runs no server (ADR 2), so the reading has to happen on the phone.

## Decision

- **Library.** `react-native-health-connect` 5.2.0, pinned. It ships its own Expo config plugin, which adds the permission rationale entries to the manifest. Version 6 needs React Native 0.89, which this Expo SDK doesn't use yet.
- **Two sources, read only.** A count habit can be linked to steps and a minutes habit to exercise minutes (`Habit.health`, saved in the habit's row). The app asks only for `READ_STEPS` and `READ_EXERCISE`, and only when a habit is linked. It never writes to Health Connect.
- **Totals from Health Connect.** The app asks Health Connect for each day's total with its aggregate call, which removes double counting when two apps record the same walk.
- **One shared check-in per day.** What is read becomes a check-in with the device name `health`, the same on every phone, so two Android phones on the same account don't count twice. Check-ins made by hand stay separate and add on top. The pure rules are in `src/core/health/health.ts`; reading is in `src/health/healthConnect.android.ts`, with an empty version for the web and iOS.
- **When it runs.** The last 7 days are read when the app starts, each time it comes back to the front, and when a habit is first linked. No background reading, which would need another permission.
- **Android 8 or newer.** Health Connect needs API level 26, so `expo-build-properties` raises the minimum from 24. Phones on Android 7 can no longer install new versions.

## Trade-offs

- Days older than a week aren't filled in after the fact.
- Nothing is read while the app stays closed, so a widget can show yesterday's number until the app is opened.
- Publishing on Google Play will need a Health Connect declaration in the Play Console. The APK on GitHub releases doesn't.
- HealthKit on iOS is left for later.
