import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { NO_BOOK, readMinutes, type Book } from '@/core/reading/reading';
import { bookNamed, type BookHit } from '@/core/reading/search';
import { addBook, clearReading, logReading, setBookStatus } from '@/store/actions';
import { useAppStore, useBooks, useReadDays } from '@/store/hooks';

import { Button, Card, Chips } from '../components';
import { useDuration } from '../format';
import { celebrate } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';
import { TimePick } from '../time/TimePick';
import { BookField } from './BookField';

const START = 20;
const MOST = 300;
const NONE: BookHit = { title: '', author: '' };

/** The whole of logging: what you're reading, if you want to say, and for how long. `reading` are the books on the go. */
export function LogReading({ reading, today }: { reading: Book[]; today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const store = useAppStore();
  const books = useBooks();
  const days = useReadDays();
  // Starts with the book read last, so most days only need the minutes.
  const [book, setBook] = useState<BookHit>(() => {
    const last = [...days].reverse().find((d) => reading.some((b) => b.id === d.bookId));
    return reading.find((b) => b.id === last?.bookId) ?? reading[0] ?? NONE;
  });
  const [minutes, setMinutes] = useState(START);
  const todayMinutes = readMinutes(days, today, today);
  const weekMinutes = readMinutes(days, addDays(today, -6), today);

  const save = () => {
    const known = bookNamed(books, book.title);
    store.transaction(() => {
      if (known && known.status !== 'reading') setBookStatus(store, known.id, 'reading', today);
      const id = known?.id ?? addBook(store, book.title, book.author, 'reading', today, Date.now()) ?? NO_BOOK;
      logReading(store, id, today, minutes);
    });
    celebrate({ kind: 'done', emoji: '📚', name: known?.title ?? (book.title.trim() || t('reading.title')) });
  };

  return (
    <Card>
      <BookField label={t('reading.what')} value={book} onChange={setBook} />
      {reading.length > 1 ? (
        <Chips<string>
          radio
          options={reading.map((b) => ({ value: b.title, label: b.title }))}
          selected={[book.title]}
          onToggle={(title) => setBook(reading.find((b) => b.title === title) ?? NONE)}
        />
      ) : null}
      <TimePick label={t('reading.minutes')} value={minutes} onChange={setMinutes} quick={[10, 20, 30, 45, 60]} min={1} max={MOST} />
      <Button kind="primary" label={t('reading.log')} onPress={save} />
      {weekMinutes > 0 ? (
        <View style={styles.row}>
          <Text accessibilityLiveRegion="polite" style={[type.label, styles.grow, { color: colors.text }]}>
            {t('reading.total', { today: duration(todayMinutes), week: duration(weekMinutes) })}
          </Text>
          {todayMinutes > 0 ? <Button kind="quiet" label={t('reading.clear')} onPress={() => clearReading(store, today)} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 140 },
});
