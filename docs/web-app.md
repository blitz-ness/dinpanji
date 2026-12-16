# Publishing the web app

The web app is a set of static files, so GitHub Pages can serve it for free,
with no server. It is published to `https://<owner>.github.io/<repo>/`, for
this repository https://blitz-ness.github.io/sirel/, on every push to main.

## Turn it on (once)

1. In the repository, open **Settings > Pages** and set **Source** to
   **GitHub Actions**.
2. Open **Settings > Secrets and variables > Actions > Variables** and add the
   repository variable `WEB_DEPLOY` with the value `true`.
3. Run the **Web app** workflow from the **Actions** tab, or push to main.

Until both are done, the workflow is skipped.

## Google sign-in on the web app

Drive sync on the web needs the web client id from
[google-sign-in.md](google-sign-in.md), with the Pages address added to the
same web client:

- Authorised JavaScript origin: `https://blitz-ness.github.io`
- Authorised redirect URI: `https://blitz-ness.github.io/sirel/settings`

## Privacy and terms pages

Each publish also turns PRIVACY.md and TERMS.md into plain pages
(`scripts/legal-page.js`):

- Privacy policy: https://blitz-ness.github.io/sirel/privacy/
- Terms of service: https://blitz-ness.github.io/sirel/terms/

Use these two addresses, with https://blitz-ness.github.io/sirel/ as the home
page, on the Branding page of Google Auth Platform, and add
`blitz-ness.github.io` under Authorised domains. Google asks for them before
the app can leave Testing.

## What the web app can't do

Reminders and the home-screen widget need the phone app. Everything else,
sync included, works in the browser. Data stays in the browser's storage for
the site, so clearing the site's data deletes it.
