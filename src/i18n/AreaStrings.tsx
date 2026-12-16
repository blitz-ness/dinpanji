import { Suspense, use, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { loadAreaStrings, type AreaLanguage } from './areas';

function Gate({ children }: { children: ReactNode }) {
  // useTranslation re-renders this on a language change, so the new language's strings load too.
  const { i18n } = useTranslation();
  const language: AreaLanguage = i18n.language === 'bn' ? 'bn' : 'en';
  // Always null on phones and always the same promise on the web: React wants use() in every render, or in none.
  const strings = loadAreaStrings(language);
  if (strings) use(strings);
  return <>{children}</>;
}

/** Shows an optional area once its strings are in. Wrap every card and screen of an area in this. */
export function AreaStrings({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
