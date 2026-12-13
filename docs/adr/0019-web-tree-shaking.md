# 19. Tree shaking for the web build

Date: 2026-12-13. Status: accepted.

## Context

DESIGN.md sets a 300 KB target for the web app's first load (compressed JavaScript), and CI fails above 400 KB. After Health Connect the first load was 397 KB, so the next feature would have failed the check.

Most of that weight is the framework. Expo Router (with the React Navigation code it ships inside it), React Native Web and React DOM come to about 297 KB on their own. Expo Router is published as CommonJS and its error screen and toast import the bottom tab bar, the sitemap and link previews whether or not an app uses them, so none of it can be dropped without patching the library. The app's own code is spread over small route chunks, and encryption, importing from other apps and the Bangla text already load only when needed.

## Decision

- **Turn on Metro tree shaking for web builds.** `EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1` and `EXPO_UNSTABLE_TREE_SHAKING=1` are set on the web build steps in `ci.yml` and `web.yml`. Expo's default Metro config already turns on the import support that tree shaking needs, so no `metro.config.js` is added. This removes unused exports of ES modules (TinyBase's React hooks and react-i18next shrink the most) and takes the first load from 397 KB to 381 KB.
- **Web only.** The flags are not in a `.env` file, which the Android build would also read. Tree shaking only runs on production bundles, and keeping it off for Android means the app on phones is bundled exactly as before.
- **Checked by running the build.** Each screen of the exported site was loaded in a headless DOM after the change, with no errors, and switching to Bangla still loads its text on demand.

## Trade-offs

- The flags are marked unstable by Expo and may change name or behaviour in a later SDK. If a web build ever breaks in a way the native app doesn't, turning them off is the first thing to try.
- `npm run build:web` on its own builds without them, so a local size check reads about 16 KB higher than CI unless the two variables are set.
- The 300 KB target still can't be met without replacing Expo Router on the web or patching it.
