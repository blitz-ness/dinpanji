# Signing and releasing the Android app

Test APKs from GitHub Actions are signed with React Native's shared debug key.
Anyone can sign an APK with that key, so it is fine for testing but not for a
beta that other people install. Beta and store builds are signed with
Dinpanji's own key, which only the maintainer holds.

Android only lets an APK install over an older one when both are signed with
the same key. So:

- Keep the key safe and keep a backup. If it is lost, every tester has to
  uninstall and install again, and loses anything not synced or exported.
- The first time you move from a debug-signed APK to one signed with the new
  key, uninstall the old app first. Export your data (Settings > Your data) or
  turn on sync before you do.

Each build's `versionCode` is the Android workflow's run number, so a newer
build always installs over an older one with the same key.

## 1. Make the signing key (once)

On your own computer, with a JDK installed (`keytool` comes with it):

```sh
keytool -genkeypair -v -storetype PKCS12 -keystore dinpanji.keystore \
  -alias dinpanji -keyalg RSA -keysize 4096 -validity 10000
```

It asks for a password and a name for the certificate. The name is public: it
is visible in every APK. Store the keystore file and the password in your
password manager, never in the repository.

## 2. Give the key to GitHub Actions

In the repository, open **Settings > Secrets and variables > Actions >
Secrets** and add four repository secrets:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The keystore as one line of base64: `base64 -i dinpanji.keystore` on macOS, `base64 -w0 dinpanji.keystore` on Linux |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password |
| `ANDROID_KEY_ALIAS` | `dinpanji`, or the alias you chose |
| `ANDROID_KEY_PASSWORD` | The key password; with PKCS12 it is the same as the keystore password |

From the next run on, APKs built on pushes and on pull requests from branches
in this repository are signed with your key. Pull requests from forks never
see secrets, so their APKs keep the debug key.

The "Show the signing certificate" step of each run prints the key's SHA-256
and SHA-1 fingerprints. Testers can compare SHA-256 with the one in the
release notes. Google sign-in needs SHA-1 as an Android client
([google-sign-in.md](google-sign-in.md)).

## 3. Make a release

1. In a pull request, set `version` in `app.json` to the new version, for
   example `0.2.0`, and add its notes to `CHANGELOG.md`.
2. After it merges, tag that commit and push the tag:

   ```sh
   git tag v0.2.0 && git push origin v0.2.0
   ```

3. The Android workflow builds the APK, checks that the tag matches
   `app.json` and that the APK is signed with your key, and makes a **draft**
   pre-release with the APK attached.
4. Open the draft on GitHub, check the notes, add the SHA-256 fingerprint, and
   publish it when you are ready. Nothing is public until you publish.
