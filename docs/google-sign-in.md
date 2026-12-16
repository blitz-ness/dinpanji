# Setting up Google sign-in for Drive sync

Drive sync needs Google OAuth client ids. They are public by design and are
compiled into the app at build time, so every fork makes its own. Until they
are set, the app works normally and Settings shows sync as not switched on.

The app asks for `drive.file`, which only lets it see files it created itself,
and for `openid`, `email` and `profile`, to show the account's email, first
name and picture. Google treats these scopes as non-sensitive, so the app does not
need Google's verification review.

## 1. Make a Google Cloud project

1. Open the Google Cloud console and create a project (any name, for example "Sirel").
2. In **APIs & Services > Library**, enable the **Google Drive API**.
3. In **Google Auth Platform** (OAuth consent screen), choose **External**, fill in the app name and your support email, and add the scopes `.../auth/drive.file`, `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. While the app is in **Testing**, add every Google account that will sign in under **Test users**. To publish it for everyone, Branding needs a home page, privacy policy and terms links; [web-app.md](web-app.md) lists them.

## 2. Android client id

1. In **Clients**, create an OAuth client of type **Android**.
2. Package name: `app.sirel`. (Before December 2026 the package was `app.dinpanji`; a client made for that name does not work with the new APKs.)
3. SHA-1 certificate fingerprint of the key that signs the APK. The test APKs from GitHub Actions use React Native's shared debug key:
   `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
   APKs signed with Sirel's own key ([releasing.md](releasing.md)) need that key's SHA-1 as a second Android client. Each Android build prints it in its "Show the signing certificate" step.
4. Under **Advanced settings**, turn on **Enable custom URI scheme**. The app returns from sign-in through `app.sirel:/oauthredirect`.

## 3. Web client id (for the web app)

1. Create an OAuth client of type **Web application**.
2. Authorised JavaScript origins: every address the web app runs at, for example `http://localhost:8081`, and `https://blitz-ness.github.io` for the published web app ([web-app.md](web-app.md)).
3. Authorised redirect URIs: the web app's address followed by `/settings`, for example `http://localhost:8081/settings` and `https://blitz-ness.github.io/sirel/settings`.

## 3b. Desktop client (for Sirel on your computer)

1. Create an OAuth client of type **Desktop app**. Google gives it a client id and a client secret. For desktop apps Google treats the secret as public, since it ships inside the app, but still asks for it when signing in.
2. Nothing else to set: the computer app signs in through your browser and comes back to a one-time address on the computer itself (`http://127.0.0.1` with a free port), which desktop clients allow by default.
3. In the repository, add the id as the Actions **variable** `DINPANJI_GOOGLE_DESKTOP_CLIENT_ID` and the secret as the Actions **secret** `DINPANJI_GOOGLE_DESKTOP_CLIENT_SECRET`. The next **Desktop** build picks them up. To build locally, set the same two names in your shell before `npx tauri build`.

## 4. Give the ids to the build

- **GitHub Actions APK:** in the repository, open **Settings > Secrets and variables > Actions > Variables** and add `GOOGLE_ANDROID_CLIENT_ID` and `GOOGLE_WEB_CLIENT_ID`. The next APK build picks them up.
- **Local development:** create a `.env.local` file (git ignores it) with:

  ```sh
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=1234-abc.apps.googleusercontent.com
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1234-def.apps.googleusercontent.com
  ```

## Troubleshooting

- **"Error 400: redirect_uri_mismatch" on Android:** the custom URI scheme setting in step 2.4 is off, or the package name differs.
- **"Access blocked: app has not completed verification":** the account is not a test user and the app is still in Testing (step 1.3).
- **Sign-in works but sync says to sign in again:** the Android client's SHA-1 does not match the key that signed the installed APK.
