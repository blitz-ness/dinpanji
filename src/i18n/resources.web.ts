/**
 * Web version of resources.ts. English is in the first load because every
 * other language falls back to it. Bangla is a separate file, fetched only
 * when someone uses it.
 */
import en from './locales/en.json';

export type Strings = typeof en;

export const bundled: Partial<Record<'en' | 'bn', Strings>> = { en };

export async function loadStrings(language: 'en' | 'bn'): Promise<Strings> {
  if (language === 'bn') return (await import('./locales/bn.json')).default;
  return en;
}
