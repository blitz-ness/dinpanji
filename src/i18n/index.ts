import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { getLocal, setLocal } from '@/store/local';

import bn from './locales/bn.json';
import en from './locales/en.json';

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

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, bn: { translation: bn } },
  lng: startingLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Switches language and remembers the choice on this device. */
export function setLanguage(language: Language): void {
  setLocal(LANGUAGE_KEY, language);
  void i18n.changeLanguage(language);
}

export default i18n;
