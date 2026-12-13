/** Links from the app to the project's public pages on GitHub. */
export const REPO_URL = 'https://github.com/blitz-ness/dinpanji';
export const PRIVACY_URL = `${REPO_URL}/blob/main/PRIVACY.md`;
export const BETA_GUIDE_URL = `${REPO_URL}/blob/main/docs/beta-testing.md`;

export interface AppInfo {
  /** The app's version, such as 0.2.0. */
  version: string;
  /** The Android or iOS build number, when there is one. */
  build: string | null;
  language: 'en' | 'bn';
}

/** The version as people should quote it: "0.2.0 (build 24)". */
export function versionLabel(info: Pick<AppInfo, 'version' | 'build'>): string {
  return info.build ? `${info.version} (build ${info.build})` : info.version;
}

/**
 * A link that opens the bug report form with the app version and language
 * already filled in. Nothing else about the person or their data goes in it.
 */
export function bugReportUrl(info: AppInfo): string {
  const params = new URLSearchParams({
    template: 'bug_report.yml',
    version: versionLabel(info),
    language: info.language === 'bn' ? 'Bangla' : 'English',
  });
  return `${REPO_URL}/issues/new?${params.toString()}`;
}
