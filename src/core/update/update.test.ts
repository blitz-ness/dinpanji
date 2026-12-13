import { describe, expect, it } from 'vitest';

import { compareVersions, isNewer, newestRelease, parseVersion, updateKey } from './update';

const page = (tag: string) => `https://github.com/blitz-ness/dinpanji/releases/tag/${tag}`;
const release = (tag: string, apk: string | null, extra: Record<string, unknown> = {}) => ({
  tag_name: tag,
  html_url: page(tag),
  draft: false,
  prerelease: true,
  assets: apk ? [{ name: 'notes.txt' }, { name: apk }] : [],
  ...extra,
});

describe('versions', () => {
  it('reads and orders versions', () => {
    expect(parseVersion('v0.10.2-beta.1')).toEqual([0, 10, 2]);
    expect(parseVersion('latest')).toBeNull();
    expect(compareVersions([0, 10, 0], [0, 9, 9])).toBeGreaterThan(0);
    expect(compareVersions([1, 0, 0], [1, 0, 0])).toBe(0);
  });
});

describe('the newest release', () => {
  it('picks the highest version that has an APK, leaving out drafts and other sites', () => {
    const list = [
      release('v0.4.0', null),
      release('v0.5.0', 'dinpanji-40.apk', { draft: true }),
      release('v0.3.1', 'dinpanji-31.apk', { html_url: 'https://example.com/releases/v0.3.1' }),
      release('v0.2.0', 'dinpanji-20.apk'),
      release('v0.3.0', 'dinpanji-30.apk'),
      'not a release',
    ];
    expect(newestRelease(list)).toEqual({ version: '0.3.0', build: 30, url: page('v0.3.0') });
  });

  it('finds nothing in an empty or unexpected answer', () => {
    expect(newestRelease([])).toBeNull();
    expect(newestRelease({ message: 'API rate limit exceeded' })).toBeNull();
  });

  it('keeps an APK without a build number', () => {
    expect(newestRelease([release('v1.0.0', 'app-release.apk')])).toMatchObject({ version: '1.0.0', build: null });
  });
});

describe('whether to offer it', () => {
  const update = { version: '0.3.0', build: 30, url: page('v0.3.0') };
  it('offers a higher version, or the same version with a higher build', () => {
    expect(isNewer(update, { version: '0.2.0', build: 99 })).toBe(true);
    expect(isNewer(update, { version: '0.3.0', build: 29 })).toBe(true);
    expect(isNewer(update, { version: '0.3.0', build: 30 })).toBe(false);
    expect(isNewer(update, { version: '0.3.0', build: null })).toBe(false);
    expect(isNewer(update, { version: '0.4.0', build: 1 })).toBe(false);
    expect(isNewer(update, { version: 'dev', build: 1 })).toBe(false);
  });

  it('names each update for "Not now"', () => {
    expect(updateKey(update)).toBe('0.3.0+30');
    expect(updateKey({ ...update, build: null })).toBe('0.3.0');
  });
});
