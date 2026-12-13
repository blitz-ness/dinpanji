import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { shelves } from '@/core/reading/reading';
import { useBooks } from '@/store/hooks';

import { Button, Card } from '../components';
import { useColors } from '../theme';
import { type } from '../tokens';
import { HighlightForm } from './Highlight';
import { ReadToday } from './ReadToday';

/** The books you're reading, on Today: mark the day and keep a quick highlight. */
export function ReadingCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const books = useBooks();
  const reading = useMemo(() => shelves(books).reading, [books]);
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('reading.card')}</Text>
      {reading.length === 0 ? (
        <Text style={[type.body, { color: colors.textMuted }]}>{t('reading.noneNow')}</Text>
      ) : (
        <>
          <ReadToday books={reading} today={today} />
          <HighlightForm books={reading} today={today} full={false} />
        </>
      )}
      <Button kind="quiet" label={t('reading.open')} onPress={() => router.push('/reading')} />
    </Card>
  );
}
