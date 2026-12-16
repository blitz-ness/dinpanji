<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-dark.svg">
  <img src="assets/brand/logo.svg" alt="Sirel" width="360">
</picture>

# Sirel

A free, open-source habit tracker with a digital companion that grows with you.

- **Forgiving:** no streak resets. Missing a day slows your progress; it never wipes it out.
- **A companion that grows:** your pet grows from a seed over about 66 active days and keeps growing after that. It never dies and never loses progress.
- **Built on the best habit books:** every feature maps to an idea from *Atomic Habits*, *Tiny Habits*, *Deep Work* and others.
- **Your data, your Drive:** the app works fully offline and syncs between your devices through a folder in your own Google Drive. There is no server.
- **English and Bangla** from day one.

> Status: heading for the public beta (roadmap phase 6). Every planned feature is built; signed releases and the web app come next.

## Platforms

Android, iOS and the web, from one codebase built with [Expo](https://expo.dev), and a small companion for Windows, Mac and Linux built with [Tauri](https://tauri.app) ([docs/desktop.md](docs/desktop.md)).

## Getting started

You need Node.js 22 or later.

```sh
npm install
npm run web        # open in a browser
npm run android    # Android emulator or device
npm run ios        # iOS simulator (macOS only)
```

### Test APK for Android

Every push to `main` builds an installable APK. Open the latest run of the **Android APK** workflow in the Actions tab, download the file under **Artifacts**, unzip it and open the `.apk` on your phone. Android asks you to allow installs from your browser or file manager the first time. A newer APK installs over the old one and keeps your data. These builds are for testing and use a shared debug signing key.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint with Expo's rules |
| `npm run format` | Prettier, in place; CI runs `npm run format:check` |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Unit tests for `src/core` and `src/sync` (Vitest) |
| `npm run build:web` | Static web build in `dist/` (CI also sets the tree-shaking flags from ADR 19) |

## Project layout

| Path | Holds |
| --- | --- |
| `src/app/` | Expo Router screens only |
| `src/core/` | Pure TypeScript: habits, schedules, the strength score and the pet engine |
| `src/sync/` | The Google Drive synchronizer |
| `src/ui/` | Design tokens and components |
| `src/widgets/` | The Android home-screen widget |
| `modules/` | Small native modules of our own |
| `desktop/` | The computer companion (Tauri: Rust in `src-tauri/`, page in `src/`) |
| `src/i18n/` | English and Bangla text |
| `assets/brand/` | The logo as SVG; the app icons are exported from it |
| `assets/pet/` | Room for a Rive version of the pet; today it is drawn in `src/ui/pet/` |
| `docs/adr/` | One short record per design decision |

## Roadmap

1. **Foundations:** repo, CI, design tokens, app shell in English and Bangla.
2. **Core tracker, offline:** habit builder, schedules, Today screen, check-ins, strength score, reminders, stats.
3. **The pet:** growth stages, moods, traits, home and journal, drawn in code until the Rive art is ready.
4. **Sync:** Drive synchronizer and per-device files (done; set up Google sign-in with [these steps](docs/google-sign-in.md)), opt-in passphrase encryption and daily snapshots (done).
5. **Widgets, weekly review and polish:** the weekly review, the Android home-screen widget, export to JSON and CSV, and import from Loop, Habitify, Sirel and any CSV or JSON are done ([docs/importing.md](docs/importing.md)).
6. **Public beta:** signed Android builds and draft releases ([releasing.md](docs/releasing.md)), then the web app and a tester guide.
7. **Version 1.x:** a focus timer with a deep-hours scoreboard and an evening shutdown routine (done), break-a-habit mode with urges, slips and what sets them off, a daily one thing with a frog tag, and steps and exercise minutes from Health Connect on Android and Apple Health on iPhone (done).
8. **Beyond habits:** optional areas drawn from productivity and health books, each off until you turn it on. A daily check-in for mood, energy, sleep and one word (done), patterns worked out on the phone (done), a life compass (done), a day planner (done), body and rest (done), attention and reflection (done), money and reading (done), gentle seasons and people (done), and notes from the books: ikigai, values, wins, worries, energy, a fix list, six seasons, dopamine resets and flow (done), starter packs with a profile that learns from what you do, sleep debt and a health check-up (done), and slip prediction with a one-tap check-in guess, starting from research and a public study and learned on the phone, an experimental on-phone AI switch for Android, and watch and phone signals (done).

## Beta

The [beta testing guide](docs/beta-testing.md) covers installing, updating and reporting problems. The web app is at https://blitz-ness.github.io/sirel/ once it is turned on, as [docs/web-app.md](docs/web-app.md) explains. The [privacy policy](PRIVACY.md) says what the app stores and where, and the [terms of service](TERMS.md) cover using it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please read the [code of conduct](CODE_OF_CONDUCT.md) first.

## Licence

Code: [Apache License 2.0](LICENSE). Pet art in `assets/pet/`: CC BY-SA 4.0.
The shared prediction weights in `src/core/predict/sharedWeights.ts` are learned from the
[LifeSnaps dataset](https://doi.org/10.5281/zenodo.6826682) by Yfantidou et al. (2022), CC BY 4.0;
no LifeSnaps data ships with the app.
The name Sirel and its logo are not covered by these licences.
