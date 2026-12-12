import { describe, expect, it } from 'vitest';

import { clientIdFor, googleClientIds } from './config';

describe('Google client ids', () => {
  it('reads and trims the build-time variables', () => {
    const ids = googleClientIds({
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: ' android.apps ',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '',
    });
    expect(ids).toEqual({ android: 'android.apps', ios: undefined, web: undefined });
    expect(clientIdFor('android', ids)).toBe('android.apps');
    expect(clientIdFor('ios', { ios: 'i' })).toBe('i');
    expect(clientIdFor('web', { web: 'w' })).toBe('w');
  });

  it('is empty when nothing is set', () => {
    expect(googleClientIds()).toEqual({ android: undefined, ios: undefined, web: undefined });
  });
});
