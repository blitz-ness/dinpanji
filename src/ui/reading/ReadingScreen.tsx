import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { finishedIn, MAX_AUTHOR, MAX_TITLE, shelves, type Book, type BookStatus } from '@/core/reading/reading';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addBook, removeBook, removeHighlight, setBookStatus } from '@/store/actions';
import { useAppStore, useAreas, useBooks, useHighlights, useReadDays, useToday } from '@/store/hooks';
import { Button, Card, Choice, Field, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { HighlightForm } from './Highlight';
import { ReadToday } from './ReadToday';
import { celebrate } from '@/ui/motion';
import { PetSays } from '../pet/PetSays';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

/** When a book is added, read outside render. */
const stamp = () => Date.now();

function AddBook() {
  const { t } = useTranslation();
  const store = useAppStore();
  const today = useToday();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<BookStatus>('reading');
  const add = () => {
    if (addBook(store, title, author, status, today, stamp())) {
      setTitle('');
      setAuthor('');
    }
  };
  return (
    <Card>
      <Field label={t('reading.title_')} value={title} onChangeText={setTitle} maxLength={MAX_TITLE} />
      <Field label={t('reading.author')} value={author} onChangeText={setAuthor} maxLength={MAX_AUTHOR} onSubmitEditing={add} />
      <Choice<BookStatus>
        options={[
          { value: 'reading', label: t('reading.status.reading') },
          { value: 'later', label: t('reading.status.later') },
          { value: 'done', label: t('reading.status.done') },
        ]}
        value={status}
        onChange={setStatus}
      />
      <Button label={t('reading.addBook')} disabled={!title.trim()} onPress={add} />
    </Card>
  );
}

function BookRow({ book, days }: { book: Book; days: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const move = (status: BookStatus) => {
    setBookStatus(store, book.id, status, today);
    if (status === 'done') celebrate({ kind: 'done', emoji: '📚', name: book.title });
  };
  const remove = async () => {
    const yes = await confirm(
      t('reading.removeTitle', { title: book.title }),
      t('reading.removeBody'),
      t('common.remove'),
      t('common.cancel'),
    );
    if (yes) removeBook(store, book.id);
  };
  const when =
    book.status === 'done' && book.finishedOn
      ? t('reading.finishedOn', { date: f.shortDate(book.finishedOn) })
      : book.status === 'reading' && book.startedOn
        ? t('reading.startedOn', { date: f.shortDate(book.startedOn), days: f.number(days), count: days })
        : '';
  return (
    <View style={styles.book}>
      <Text style={[type.body, { color: colors.text }]}>{book.author ? `${book.title} · ${book.author}` : book.title}</Text>
      {when ? <Text style={[type.caption, { color: colors.textMuted }]}>{when}</Text> : null}
      <View style={styles.row}>
        {book.status !== 'reading' ? <Button kind="quiet" label={t('reading.toReading')} onPress={() => move('reading')} /> : null}
        {book.status === 'reading' ? <Button kind="quiet" label={t('reading.toDone')} onPress={() => move('done')} /> : null}
        {book.status === 'reading' ? <Button kind="quiet" label={t('reading.toLater')} onPress={() => move('later')} /> : null}
        <Button kind="quiet" label={t('common.remove')} onPress={() => void remove()} />
      </View>
    </View>
  );
}

function ReadingScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const books = useBooks();
  const highlights = useHighlights();
  const readDays = useReadDays();
  const areas = useAreas();
  const shelf = useMemo(() => shelves(books), [books]);
  const daysByBook = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of readDays) out.set(d.bookId, (out.get(d.bookId) ?? 0) + 1);
    return out;
  }, [readDays]);
  const titles = useMemo(() => new Map(books.map((b) => [b.id, b.title])), [books]);
  const areaNames = useMemo(() => new Map(areas.map((a) => [a.id, `${a.emoji} ${a.name}`])), [areas]);
  const recent = useMemo(() => [...highlights].reverse().slice(0, 30), [highlights]);
  const year = today.slice(0, 4);
  const doneThisYear = finishedIn(books, year);

  const shelfOf = (list: Book[], empty: string) => (
    <Card>
      {list.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{empty}</Text> : null}
      {list.map((b) => (
        <BookRow key={b.id} book={b} days={daysByBook.get(b.id) ?? 0} />
      ))}
    </Card>
  );

  return (
    <Screen back title={t('reading.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('reading.intro')}</Text>

      <SectionTitle>{t('reading.now')}</SectionTitle>
      {shelf.reading.length > 0 ? (
        <Card>
          <ReadToday books={shelf.reading} today={today} />
        </Card>
      ) : null}
      {shelf.reading.length > 0 ? (
        shelfOf(shelf.reading, '')
      ) : (
        <Card>
          <PetSays text={t('reading.noneNow')} />
        </Card>
      )}

      {shelf.reading.length > 0 ? (
        <>
          <SectionTitle>{t('reading.keepTitle')}</SectionTitle>
          <Card>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('reading.keepHint')}</Text>
            <HighlightForm books={shelf.reading} today={today} />
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('reading.addTitle')}</SectionTitle>
      <AddBook />

      <SectionTitle>{t('reading.later')}</SectionTitle>
      {shelfOf(shelf.later, t('reading.noneLater'))}

      <SectionTitle>{t('reading.done')}</SectionTitle>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {t('reading.thisYear', { count: doneThisYear, n: f.number(doneThisYear), year: f.digits(Number(year)) })}
      </Text>
      {shelfOf(shelf.done, t('reading.noneDone'))}

      <SectionTitle>{t('reading.highlights')}</SectionTitle>
      <Card>
        {recent.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('reading.noneHighlights')}</Text> : null}
        {recent.map((h) => (
          <View key={h.id} style={styles.book}>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {[f.shortDate(h.day), titles.get(h.bookId) ?? '', areaNames.get(h.areaId) ?? ''].filter(Boolean).join(' · ')}
            </Text>
            {h.text ? <Text style={[type.body, { color: colors.text }]}>{`“${h.text}”`}</Text> : null}
            {h.note ? <Text style={[type.body, { color: colors.textMuted }]}>{h.note}</Text> : null}
            <Button kind="quiet" label={t('common.remove')} onPress={() => removeHighlight(store, h.id)} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  book: { gap: space.xs },
});

export function ReadingScreen() {
  return (
    <AreaStrings>
      <ReadingScreenBody />
    </AreaStrings>
  );
}
