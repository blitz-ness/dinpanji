# 75. Limits for single apps

Date: 2026-12-17. Status: accepted.

## Context

Digital Minimalism asks for a rule for each app, and Attention had only one number
for the whole phone, judged by the person. Android's usage access, already used for
work apps, can say how long an app was in front. It doesn't tell ordinary apps when
a limit is reached: that call is kept for system apps. The hourly background task is
too late for a 15-minute limit.

## Decision

- **The phone checks for itself.** `AppWatch` in `modules/phone-use` works out the
  earliest moment a limit could run out, sets one inexact alarm and looks then. An
  alarm may ring late by three quarters of its wait, so it's set early to allow for
  that. With no limited app open it waits at least five minutes.
- **The alarm never wakes the phone,** and needs no exact-alarm permission. A phone
  that sleeps has no app in front.
- **It tells once a day for each app and blocks nothing.** Blocking would need
  accessibility access, which sees everything on the screen.
- **Limits stay on the phone.** Another phone has other apps. Up to ten, and only
  those apps' times are read.
- **Words are written by the app and stored with the limits,** so the notice is in
  the person's language without starting JavaScript.
- **Not on iPhone.** Apple's Screen Time needs a special permission from Apple.

## Consequences

- A notice can come some minutes late, most often for an app opened just after a
  look. The app says so.
- Phones that stop background apps hard may delay it until Sirel is opened.
