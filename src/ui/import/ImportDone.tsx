import { useTranslation } from 'react-i18next';

import type { ImportResult } from '@/store/importData';
import { usePet, usePetSettings } from '@/store/hooks';
import { useFormat } from '@/ui/format';
import InfoSheet from '@/ui/InfoSheet';
import { Pet } from '@/ui/pet/Pet';

/** Says what came in, once it is saved. */
export function ImportDone({ result, onClose }: { result: ImportResult; onClose: () => void }) {
  const { t } = useTranslation();
  const f = useFormat();
  const pet = usePet();
  const { color, hidden } = usePetSettings();
  const count = (key: string, n: number) => t(key, { n: f.number(n), count: n });
  const others =
    result.reviewsAdded +
    result.focusAdded +
    result.dailiesAdded +
    result.dayLogsAdded +
    result.areasAdded +
    result.aimsAdded +
    result.planItemsAdded +
    result.movesAdded +
    result.mindAdded +
    result.booksAdded +
    result.peopleAdded +
    result.notesAdded;
  const nothing = result.habitsAdded + result.daysAdded + result.restsAdded + result.urgesAdded + others === 0;
  const lines = [
    nothing
      ? t('import.doneNothing')
      : t('import.done', {
          habits: count('import.newHabitCount', result.habitsAdded),
          days: count('import.dayCount', result.daysAdded),
        }),
    result.habitsMatched > 0 && !nothing ? count('import.doneJoined', result.habitsMatched) : '',
    others > 0 ? count('import.doneOthers', others) : '',
    result.daysSkipped > 0 ? t('import.kept', { days: f.number(result.daysSkipped), count: result.daysSkipped }) : '',
  ];
  return (
    <InfoSheet
      title={t(nothing ? 'import.doneNothingTitle' : 'import.doneTitle')}
      text={lines.filter(Boolean).join('\n')}
      onClose={onClose}
      art={hidden ? undefined : <Pet stage={pet.stage} mood="happy" color={color} traits={[]} size={120} />}
    />
  );
}
