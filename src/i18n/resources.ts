/**
 * The app's strings. Phones ship both languages inside the app, so both are
 * ready at once. The web version, resources.web.ts, loads Bangla only when
 * it is used, which keeps the web app's first load small.
 */
import bn from './locales/bn.json';
import en from './locales/en.json';

export type Strings = typeof en;

export const bundled: Partial<Record<'en' | 'bn', Strings>> = { en, bn };

export async function loadStrings(language: 'en' | 'bn'): Promise<Strings> {
  return language === 'bn' ? bn : en;
}
