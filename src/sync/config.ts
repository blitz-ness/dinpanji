/**
 * Google OAuth client ids. They are public by design (ADR 6) and are set at
 * build time through EXPO_PUBLIC_ variables, so forks use their own.
 */
export interface GoogleClientIds {
  android?: string;
  ios?: string;
  web?: string;
}

export function googleClientIds(env: Record<string, string | undefined> = readEnv()): GoogleClientIds {
  const clean = (value: string | undefined) => (value && value.trim() ? value.trim() : undefined);
  return {
    android: clean(env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID),
    ios: clean(env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    web: clean(env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  };
}

export function clientIdFor(platform: string, ids: GoogleClientIds): string | undefined {
  if (platform === 'android') return ids.android;
  if (platform === 'ios') return ids.ios;
  return ids.web;
}

function readEnv(): Record<string, string | undefined> {
  // Expo replaces these exact expressions at build time; a dynamic lookup would not be replaced.
  return {
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  };
}
