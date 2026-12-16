import { useTranslation } from 'react-i18next';

import type { JournalEntry, PetState } from '@/core/pet';

import { useFormat } from '../format';

/** Words about the pet, shared by the Today card and the pet screen. */
export function usePetText(pet: PetState, name: string) {
  const { t } = useTranslation();
  const f = useFormat();
  const displayName = name || t('pet.defaultName');
  const stage = t(`pet.${pet.stage}`);
  const mood = t(`pet.mood.${pet.mood}`, { name: displayName });
  const next =
    pet.stage === 'seed'
      ? t('pet.toHatch')
      : pet.next
        ? t('pet.toNext', { count: pet.daysToNext, days: f.number(pet.daysToNext), next: t(`pet.${pet.next}`) })
        : t('pet.final');
  const description = t('pet.description', {
    name: displayName,
    stage,
    mood,
    count: pet.activeDays,
    days: f.number(pet.activeDays),
  });
  return { displayName, stage, mood, next, description };
}

export function useJournalText() {
  const { t } = useTranslation();
  const f = useFormat();
  return (entry: JournalEntry, habitName: (id: string) => string, petName: string): string => {
    const name = petName || t('pet.defaultName');
    switch (entry.kind) {
      case 'planted':
        return t('journal.planted', { name });
      case 'stage':
        return t('journal.stage', { name, stage: t(`pet.${entry.stage}`) });
      case 'trait':
        return t(entry.second ? 'journal.secondTrait' : 'journal.trait', {
          name,
          trait: t(`trait.${entry.trait}`),
        });
      case 'welcomeBack':
        return t('journal.welcomeBack', { name, days: entry.away });
      case 'habit':
        return t(`journal.${entry.milestone}`, { habit: habitName(entry.habitId) });
      case 'review':
        return entry.oneThing
          ? t('journal.reviewWithOneThing', { name, week: f.shortDate(entry.weekStart), oneThing: entry.oneThing })
          : t('journal.review', { name, week: f.shortDate(entry.weekStart) });
    }
  };
}
