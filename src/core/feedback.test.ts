import { describe, expect, it } from 'vitest';

import { bugReportUrl, makerPhotoUrl, versionLabel } from './feedback';

describe('feedback links', () => {
  it('quote the build number when there is one', () => {
    expect(versionLabel({ version: '0.2.0', build: '24' })).toBe('0.2.0 (build 24)');
    expect(versionLabel({ version: '0.2.0', build: null })).toBe('0.2.0');
  });

  it('ask GitHub for the profile picture afresh each day', () => {
    expect(makerPhotoUrl('2026-12-17')).toBe('https://github.com/blitz-ness.png?size=288&day=2026-12-17');
  });

  it('open the bug form with only the version and language filled in', () => {
    const url = new URL(bugReportUrl({ version: '0.2.0', build: '24', language: 'bn' }));
    expect(url.origin + url.pathname).toBe('https://github.com/blitz-ness/sirel/issues/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: 'bug_report.yml',
      version: '0.2.0 (build 24)',
      language: 'Bangla',
    });
  });
});
