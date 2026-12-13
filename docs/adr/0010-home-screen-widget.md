# 10. Home-screen widget

Date: 2026-12-13. Status: accepted.

## Context

The plan asks for home-screen widgets that check off a habit without opening the app. Expo SDK 58 ships `expo-widgets`, which draws widgets from Expo UI components on Android (through Jetpack Glance) and iOS (WidgetKit). A widget's layout runs in its own small JavaScript runtime: it sees only its props, cannot import code and cannot reach the app's database.

## Decision

**One Android widget first.** "Dinpanji: today" lists the habits still planned for today, in Today's order, up to six, with a count such as 3/8 or a tick. iOS widgets need an App Group and an Apple developer account to build and test, so they wait until there is an iOS build.

**A tap never needs the app.** Tapping a habit runs the widget's own tap handler, which marks it in the widget straight away and adds a tap record `{id, day, at}` to the widget's stored props. A widget tap never undoes anything, because widgets are easy to brush by accident: done-or-not and timed habits become done, counted habits get one more. Tapping a done habit or the title opens the app.

**The app turns taps into check-ins.** When the app starts, comes to the front, or hears a tap while it is running, it reads the widget's stored props, applies every tap newer than the last one it applied (kept per device as `widgetTapsAppliedUntil`), and then sends the widget fresh props. Recording the newest applied tap, not clearing the list, means a tap is applied once even if the app is closed halfway. The planning is pure and tested in `src/core/widget/today.ts`.

**Reading the props back.** `expo-widgets` has no Android call to read a widget's props, so a small local module (`modules/widget-taps`, about 10 lines of Kotlin) reads them from the storage `expo-widgets` 58 uses. If a later version moves that storage, the module finds nothing: taps made while the app was closed would then wait in the widget until the app is opened, and the widget would show the app's state again. The version is checked when `expo-widgets` is updated.

**Staying current.** The app refreshes the widget whenever habits or check-ins change, including changes that arrive by sync, and at midnight while it runs. The widget compares its own date with the day it was drawn for; on a new day it shows "Open Dinpanji to see today's habits" instead of yesterday's list, and taps on it do nothing.

**Text.** The widget cannot look up translations, so the app sends the text ready to show, in English or Bangla, with the digits to use.

## Trade-offs

- While the app is closed, the widget's ticks are only on the widget. Sync to other devices, the pet and streaks catch up the next time the app opens.
- If the app is not opened for days, the widget shows the open-the-app message after midnight. A widget can't refresh by itself without the app's data.
- Taps beyond 200 while the app stays closed drop the oldest ones.
- The widget's colours follow light and dark mode, but not the person's large-text setting beyond what Android scales by itself.
