/**
 * Signs release builds with Dinpanji's own key when the build machine has it,
 * and numbers each build so a newer APK always installs over an older one.
 *
 * The key never lives in the repository. CI writes it to a temporary file and
 * passes its path and passwords in these environment variables:
 *   DINPANJI_KEYSTORE_FILE, DINPANJI_KEYSTORE_PASSWORD, DINPANJI_KEY_ALIAS, DINPANJI_KEY_PASSWORD
 * Without them, release builds fall back to React Native's shared debug key,
 * as before. DINPANJI_VERSION_CODE, when set, becomes the Android versionCode.
 * See docs/releasing.md.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `        release {
            if (System.getenv('DINPANJI_KEYSTORE_FILE')) {
                storeFile file(System.getenv('DINPANJI_KEYSTORE_FILE'))
                storePassword System.getenv('DINPANJI_KEYSTORE_PASSWORD')
                keyAlias System.getenv('DINPANJI_KEY_ALIAS')
                keyPassword System.getenv('DINPANJI_KEY_PASSWORD')
            }
        }
`;

const RELEASE_SIGNING = "signingConfig System.getenv('DINPANJI_KEYSTORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function addReleaseSigning(gradle) {
  if (gradle.includes('DINPANJI_KEYSTORE_FILE')) return gradle;
  const signingStart = gradle.indexOf('signingConfigs {');
  const releaseType = gradle.indexOf('release {', gradle.indexOf('buildTypes {'));
  if (signingStart < 0 || releaseType < 0) throw new Error('withReleaseSigning: app/build.gradle has an unexpected shape');
  // Close of the debug signing block's parent: the first "\n    }" after signingConfigs.
  const signingEnd = gradle.indexOf('\n    }', signingStart);
  const releaseDebugLine = gradle.indexOf('signingConfig signingConfigs.debug', releaseType);
  if (signingEnd < 0 || releaseDebugLine < 0) throw new Error('withReleaseSigning: app/build.gradle has an unexpected shape');
  const withLine =
    gradle.slice(0, releaseDebugLine) + RELEASE_SIGNING + gradle.slice(releaseDebugLine + 'signingConfig signingConfigs.debug'.length);
  return withLine.slice(0, signingEnd + 1) + SIGNING + withLine.slice(signingEnd + 1);
}

module.exports = function withReleaseSigning(config) {
  const code = Number(process.env.DINPANJI_VERSION_CODE);
  if (Number.isInteger(code) && code > 0) config.android = { ...config.android, versionCode: code };
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') throw new Error('withReleaseSigning: expected a Groovy build.gradle');
    mod.modResults.contents = addReleaseSigning(mod.modResults.contents);
    return mod;
  });
};

module.exports.addReleaseSigning = addReleaseSigning;
