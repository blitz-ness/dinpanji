# 5. The pet is drawn in code for now

Date: 2026-12-12. Status: accepted. Motion and the hatching day are updated by [0057](0057-animated-pet.md).

## Context

The plan calls for an animated pet made with Rive, with art under CC BY-SA in `assets/pet/`. That art does not exist yet, and the pet's rules (growth, mood, traits, home, journal) can be built and tested without it.

## Decision

**Drawing.** The pet is drawn with SVG shapes in `src/ui/pet/PetArt.tsx`: `react-native-svg` on Android and iOS, plain DOM `<svg>` on the web (`svg.web.ts`), so the web bundle does not carry the native SVG library. Breathing and the hop after a check-in use React Native's `Animated`, and both are turned off when the system asks for reduced motion. The component takes only the pet's state as props, so a Rive version can replace it later without touching the rules.

**Rules,** all pure functions in `src/core/pet/`:

- *Growth:* active days (days with at least one check-in) move the pet through seed, hatchling (7), sprout (21), young (66), adult (180) and sage (365). Nothing ever takes a stage away.
- *Mood:* happy on a day with a check-in; waiting otherwise; sleeping at night (22:00 to 05:00); napping after 3 quiet days; a welcome-back party on the first check-in after a nap. There is no sad, sick or dead state.
- *Traits:* each habit maps to one of seven traits from its identity line, then its name (English and Bangla keywords), else explorer. The trait with the most active days shows from the sprout stage, the second from adult.
- *Home:* one object per active habit, lit once it is done today.
- *Journal:* derived from the check-ins each time it is shown (planted, stages, traits, welcome-backs, habits reaching 50 % and 80 % strength), newest first, at most 60 entries. It is never stored, so it cannot disagree with the data and needs no sync.

**Settings.** Name, colour and whether the pet shows on the Today screen are stored as synced values. Hiding the pet changes nothing about its growth.

## Trade-offs

Code-drawn shapes look simpler than illustrated art. When the Rive rig lands, `PetArt` is swapped and this record is updated.
