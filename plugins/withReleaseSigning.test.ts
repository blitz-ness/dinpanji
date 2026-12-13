import { describe, expect, it } from 'vitest';

import { addReleaseSigning } from './withReleaseSigning';

// The part of app/build.gradle that Expo's prebuild writes for this SDK.
const GRADLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            shrinkResources false
        }
    }
}
`;

describe('release signing plugin', () => {
  it('adds a release key read from the environment, and uses it for release builds only when it is there', () => {
    const out = addReleaseSigning(GRADLE);
    expect(out).toContain("        release {\n            if (System.getenv('DINPANJI_KEYSTORE_FILE')) {");
    expect(out).toContain(
      "signingConfig System.getenv('DINPANJI_KEYSTORE_FILE') ? signingConfigs.release : signingConfigs.debug\n            shrinkResources",
    );
    // Debug builds keep the debug key, and the signing block sits inside signingConfigs.
    expect(out).toContain('        debug {\n            signingConfig signingConfigs.debug\n        }');
    expect(out.indexOf('DINPANJI_KEYSTORE_PASSWORD')).toBeLessThan(out.indexOf('buildTypes {'));
  });

  it('changes nothing the second time', () => {
    const once = addReleaseSigning(GRADLE);
    expect(addReleaseSigning(once)).toBe(once);
  });

  it('refuses a build file it does not recognise', () => {
    expect(() => addReleaseSigning('android {}')).toThrow(/unexpected shape/);
  });
});
