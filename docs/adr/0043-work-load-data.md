# 43. Work load read from the calendar and app use, as daily totals

Date: 2026-12-14. Status: accepted.

## Context

The work-life balance part predicts burnout, so it needs to know how heavy
work is without the person typing it in. The app has no server. Gmail's
metadata scope is "restricted" (it needs a paid security review), Slack needs
an admin to approve an app, WhatsApp has no API for personal accounts and
Telegram would need its sign-in code. iPhone gives apps no Screen Time
numbers.

## Decision

- **Three sources, each opt-in.** The phone's calendar (expo-calendar, start,
  end, all-day and busy only), minutes per app from Android's usage access for
  apps the person marks, and the same from the computer companion. No message
  or mail API is used.
- **Daily totals only.** Two synced tables keyed `device|day`: `workUse`
  (minutes in work apps and in "both" apps, the part outside working hours,
  the first and last use) and `meetings` (minutes, count, the longest run with
  gaps under ten minutes, minutes outside working hours, first start and last
  end). Calendar rows are written for the two weeks ahead too, for the
  forecast. App kinds the person sets live in `workApps`, computer apps keyed
  `pc:name` so they never mix with Android packages.
- **Combining devices.** App minutes add up across devices (capped at a day);
  meetings take the largest figure, since two phones usually see the same
  calendar (`combineWork` in `src/core/balance/work.ts`).
- **Working hours set by the person**, defaulting to 9 to 5 on the region's
  usual week (Sunday to Thursday in Bangladesh and the Gulf). A night shift
  can run past midnight.
- **Missing isn't zero.** A day with no row from a source is unknown, and the
  model will treat it that way.
- **Nothing on the web.** The web app has no calendar or app use to read and
  only sees what phones and computers sync.

## Consequences

- WRITE_CALENDAR is blocked in the Android manifest; the app only reads.
- The Android module adds a `<queries>` entry for launcher apps so it can show
  app names for marking.
- Linux on Wayland can't report the app in front, so there the laptop gives
  overall time only.

## Amended 2026-12-17

expo-calendar asks Android for reading and writing together and only says yes
to both. With WRITE_CALENDAR blocked the answer was always no, so no calendar
was ever read. The app now asks for READ_CALENDAR itself and uses the
library's newer functions, which need nothing more to read. Don't go back to
`expo-calendar/legacy` or the library's own permission calls on Android.

Each calendar is marked work or personal, starting as personal. The marks stay
on the device, since calendar ids differ between phones.
