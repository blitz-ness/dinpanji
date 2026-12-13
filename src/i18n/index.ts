import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { getLocal, setLocal } from '@/store/local';

import { bundled, loadStrings } from './resources';

export const SUPPORTED_LANGUAGES = ['en', 'bn'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

const LANGUAGE_KEY = 'language';

function isLanguage(value: unknown): value is Language {
  return (SUPPORTED_LANGUAGES as readonly unknown[]).includes(value);
}

function startingLanguage(): Language {
  const saved = getLocal(LANGUAGE_KEY);
  if (isLanguage(saved)) return saved;
  return getLocales()[0]?.languageCode === 'bn' ? 'bn' : 'en';
}

const i18n = createInstance();
const first = startingLanguage();

const resources: Partial<Record<Language, { translation: object }>> = {};
for (const language of SUPPORTED_LANGUAGES) {
  const strings = bundled[language];
  if (strings) resources[language] = { translation: strings };
}

void i18n.use(initReactI18next).init({
  resources,
  // Languages that are not bundled are added later with addResourceBundle.
  partialBundledLanguages: true,
  lng: resources[first] ? first : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Adds a language's strings if they are not loaded yet, then switches to it. */
async function switchTo(language: Language): Promise<void> {
  if (!i18n.hasResourceBundle(language, 'translation')) {
    i18n.addResourceBundle(language, 'translation', await loadStrings(language));
  }
  await i18n.changeLanguage(language);
}

let ready = Boolean(resources[first]);

/**
 * Settles once the starting language's strings are in. On phones that is at
 * once; on the web it can wait for the Bangla file. If that file fails to
 * load, the app carries on in English.
 */
export const languageReady: Promise<void> = ready
  ? Promise.resolve()
  : switchTo(first)
      .catch((error: unknown) => console.error('Could not load the language file', error))
      .then(() => {
        ready = true;
      });

export function isLanguageReady(): boolean {
  return ready;
}

/** Switches language and remembers the choice on this device. */
export function setLanguage(language: Language): void {
  setLocal(LANGUAGE_KEY, language);
  switchTo(language).catch((error: unknown) => console.error('Could not load the language file', error));
}

export default i18n;
