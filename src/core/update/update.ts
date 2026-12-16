/**
 * Finds out whether a newer Android build is on the project's releases page.
 * The app asks GitHub's public API once a day; nothing about the person or
 * their data goes in the request. A release counts only when it carries an
 * APK, so a release still being built is never offered.
 */
import { REPO_URL } from '../feedback';

export const RELEASES_API = 'https://api.github.com/repos/blitz-ness/sirel/releases?per_page=10';

export interface AvailableUpdate {
  /** The release's version, such as 0.3.0. */
  version: string;
  /** The build number in the APK's name, when it has one. */
  build: number | null;
  /** The release's page, where the APK is downloaded. */
  url: string;
}

export interface InstalledVersion {
  version: string;
  build: number | null;
}

type Version = [number, number, number];

/** "v0.3.0" or "0.3.0-beta.1" as three numbers; anything after them is ignored. */
export function parseVersion(text: string): Version | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(text.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function compareVersions(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

const APK = /^(?:sirel|dinpanji)-(\d+)\.apk$/;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The newest published release with an APK, from the API's list, or null. */
export function newestRelease(json: unknown): AvailableUpdate | null {
  if (!Array.isArray(json)) return null;
  let best: { update: AvailableUpdate; version: Version } | null = null;
  for (const release of json) {
    if (!isObject(release) || release.draft === true || typeof release.tag_name !== 'string') continue;
    const version = parseVersion(release.tag_name);
    const url = typeof release.html_url === 'string' ? release.html_url : '';
    // Only this project's own release pages are ever opened.
    if (!version || !url.startsWith(`${REPO_URL}/releases/`)) continue;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apk = assets.find((a) => isObject(a) && typeof a.name === 'string' && a.name.endsWith('.apk'));
    if (!isObject(apk)) continue;
    const build = APK.exec(String(apk.name));
    const update: AvailableUpdate = { version: version.join('.'), build: build ? Number(build[1]) : null, url };
    if (!best || compareVersions(version, best.version) > 0) best = { update, version };
  }
  return best?.update ?? null;
}

/** Whether an update is newer than what is installed: a higher version, or the same version with a higher build. */
export function isNewer(update: AvailableUpdate, installed: InstalledVersion): boolean {
  const theirs = parseVersion(update.version);
  const ours = parseVersion(installed.version);
  if (!theirs || !ours) return false;
  const order = compareVersions(theirs, ours);
  if (order !== 0) return order > 0;
  return update.build !== null && installed.build !== null && update.build > installed.build;
}

/** A short key for an update, so "Not now" hides that one and no newer one. */
export function updateKey(update: AvailableUpdate): string {
  return update.build === null ? update.version : `${update.version}+${update.build}`;
}

/** What to say after a check the person asked for; `found` is undefined when the check couldn't run. */
export function checkResult(found: AvailableUpdate | null | undefined, installed: InstalledVersion): 'failed' | 'newest' | 'ready' {
  if (found === undefined) return 'failed';
  return found && isNewer(found, installed) ? 'ready' : 'newest';
}
