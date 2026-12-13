/** Web version of areas.ts: each language's area strings are fetched the first time an area shows. */
import i18n from './index';

export type AreaLanguage = 'en' | 'bn';

const loaded = new Set<AreaLanguage>();
const loading = new Map<AreaLanguage, Promise<void>>();

export function areaStringsReady(language: AreaLanguage): boolean {
  return loaded.has(language);
}

export function loadAreaStrings(language: AreaLanguage): Promise<void> {
  let promise = loading.get(language);
  if (!promise) {
    promise = (language === 'bn' ? import('./locales/areas.bn.json') : import('./locales/areas.en.json')).then((m) => {
      // Added on top of the language's main strings, which are always in before its screens show.
      i18n.addResourceBundle(language, 'translation', m.default, true, false);
      loaded.add(language);
    });
    // A failed fetch can be tried again next time.
    promise.catch(() => loading.delete(language));
    loading.set(language, promise);
  }
  return promise;
}
