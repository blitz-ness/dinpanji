# 78. Credits, and which logos we show

Date: 2026-12-17. Status: accepted.

## Decision

- Settings has a Credits page: who makes Sirel (the name and picture from
  their public GitHub profile, no email), what it is made with, and whose open work it uses.
- A logo is shown only when its owner's rules allow this use, in its own shape and
  colours. Checked on 2026-12-17:

| Project | Shown as | Why |
|---|---|---|
| Expo | logo | Its brand page allows "This app is made using Expo", unchanged and smaller than our own name |
| TypeScript | logo | Its branding page offers the blue mark, but not as an app's own logo |
| React Native | logo | React's logo file comes from an MIT-licensed repository; used only to name the project |
| Kotlin | icon | Its guidelines allow the icon among other languages' icons |
| Rust | name | Its policy clearly allows the word; this use of the logo isn't covered |
| Tauri | name | The logo is CC BY-NC-ND, which bars commercial use |

- The page says that the logos belong to their owners, who have no part in Sirel.

## Consequences

- The picture is loaded from GitHub each time the page opens, so a new one shows by
  itself. GitHub then sees the person's IP address, which `PRIVACY.md` says. The copy
  in `assets/brand/maker.jpg` shows while it loads and when there is no connection.
- Adding a logo means reading its owner's rules first and adding a row here.
