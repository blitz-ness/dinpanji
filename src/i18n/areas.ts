/**
 * Strings for the optional areas (check-in, patterns, compass, planner and
 * the ones after). Phones ship them inside the app, so they are added at
 * once. The web version, areas.web.ts, fetches them only when an area is
 * turned on, which keeps the first load the same for people who never do.
 */
import i18n from './index';
import bn from './locales/areas.bn.json';
import en from './locales/areas.en.json';

i18n.addResourceBundle('en', 'translation', en, true, false);
i18n.addResourceBundle('bn', 'translation', bn, true, false);

export type AreaLanguage = 'en' | 'bn';

export function areaStringsReady(_language: AreaLanguage): boolean {
  return true;
}

export function loadAreaStrings(_language: AreaLanguage): Promise<void> {
  return Promise.resolve();
}
