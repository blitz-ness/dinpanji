# 48. Break reminders from the computer companion

Date: 2026-12-14. Status: accepted.

## Context

The work-life balance plan suggests short breaks every 60 to 90 minutes of
continuous work. The phone can't see a long sitting at the computer, but the
computer companion already notes each stretch of use from the keyboard and
mouse idle time, every 30 seconds.

## Decision

- **Decided on the computer, from the stretch it already keeps.** The
  current stretch is the last span of use; two minutes or more without input
  ends it (the existing idle rule). When it reaches the chosen length, the
  companion shows a system notification through `tauri-plugin-notification`.
  If the stretch goes on, another follows every 30 minutes. Pausing stops
  reminders. The rule is `Activity::break_due` in
  `desktop/src-tauri/src/activity.rs`, with tests.
- **Off until chosen,** with three lengths: 60, 75 and 90 minutes. The
  choice and the notification's words, in the window's language, are saved
  with the activity file on this computer; nothing new is synced.
- **No click action.** Desktop notifications in Tauri 2 can't run code on a
  click, so the reminder only says what to do.

## Consequences

- One new dependency, `tauri-plugin-notification` 2.8 (notify-rust on
  Linux, the system notification centre on Mac and Windows).
- The reminder depends on the companion running; closing the window keeps it
  running in the tray.
