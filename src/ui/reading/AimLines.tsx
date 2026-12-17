import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useBooks, useHighlights } from '@/store/hooks';

import { useColors } from '../theme';
import { Fold } from '../today/Fold';
import { type } from '../tokens';

/** The lines you kept for an aim, where you think about that aim. */
export function AimLines({ period }: { period: string }) {
  const { t } = useTranslation();
  const colors = useColors();
  const books = useBooks();
  const lines = useHighlights().filter((h) => h.aim === period);
  if (lines.length === 0) return null;
  return (
    <Fold label={t('compass.lines')}>
      {lines.map((h) => (
        <Text key={h.id} style={[type.body, { color: colors.text }]}>
          {[h.text ? `“${h.text}”` : '', h.note, books.find((b) => b.id === h.bookId)?.title].filter(Boolean).join('\n')}
        </Text>
      ))}
    </Fold>
  );
}
