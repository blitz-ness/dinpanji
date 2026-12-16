# 60. A persona card, and Energy instead of Charge

Date: 2026-12-16. Status: accepted. Builds on the profile and its learning; the
Charge score of ADR 52 keeps its maths and changes its name.

## Context

The profile page showed five answers and a list of findings. The owner wanted a
persona card: who this person is, drawn from all they do in the app, with their
picture. They also found the word Charge odd for how a body is doing.

## Decision

- **One pure function**, `core/persona/portrait.ts`, reads the last 28 days of
  every area and returns a chronotype and eleven parts. A part has a one-word
  note, figures, and a score only where "how full" is honest (habits, sleep,
  movement, focus, mood, work). Too little data gives no note, never a guess.
- **The chronotype** comes from the middle of the night's sleep: before 2:30 is
  early, from 4:00 is late.
- **Health is described, not judged.** Heart rate is only set beside the
  person's own usual. It has no score and no place in the shape.
- **The card lists strengths and what is hard**, at most three each, in plain
  sentences that don't blame.
- **Nothing is stored or synced.** The persona is worked out when the page opens.
- **The picture and name stay on the device.** The default is the Google
  account's picture, copied once per sign-in, then a drawing. Choosing a photo
  uses the file picker already in the app, so there is no new permission.
- **Charge is called Energy** everywhere a person reads it. The code keeps
  `charge`. The 1 to 5 rating in the check-in is "How energetic you feel", so
  the two are not mixed up.

## Trade-offs

- A picture has to be set on each device. Syncing it would put a photo in the
  sync file that every device rewrites.
- On iPhone the file picker opens Files, not Photos.
- The thresholds behind the notes are judgement calls, written as constants at
  the top of the file.
