import { describe, expect, it } from 'vitest';

import { bugReportUrl, versionLabel } from './feedback';

describe('feedback links', () => {
  it('quote the build number when there is one', () => {
    expect(versionLabel({ version: '0.2.0', build: '24' })).toBe('0.2.0 (build 24)');
    expect(versionLabel({ version: '0.2.0', build: null })).toBe('0.2.0');
  });

  it('open the bug form with only the version and language filled in', () => {
    const url = new URL(bugReportUrl({ version: '0.2.0', build: '24', language: 'bn' }));
    expect(url.origin + url.pathname).toBe('https://github.com/blitz-ness/dinpanji/issues/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: 'bug_report.yml',
      version: '0.2.0 (build 24)',
      language: 'Bangla',
    });
  });
});
