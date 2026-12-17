# 72. The pet shows you around

Date: 2026-12-17. Status: accepted.

## Context

A new user lands on an empty planet and has to find out alone what the app is for
and where things are. They need a short, skippable introduction and a tour.

## Decision

- **The intro is drawn by the app, not a video file.** Six scenes of about four
  seconds use the pet that is already there, so it follows the language, the pet's
  colour and reduced motion, and adds nothing to download.
- **It plays once, by itself, for someone with no habits yet.** "Seen" is kept on
  the device and does not sync. Skipping counts as seen.
- **The tour points at the real buttons.** Screens wrap what it shows in
  `<Spot id="…">`, and the tour measures it. When a button can't be found, the
  bubble stands in the middle and the tour goes on.
- **Nothing waits for either.** Both can be left at every step, and both can be
  played again under Settings, Help.
- **With reduced motion or a screen reader on, the intro waits for the button**
  instead of moving on by itself.

## Consequences

- A button the tour names must keep its `Spot` when its page is redesigned.
- Someone who adds a second device before its first sync may see the intro there.
