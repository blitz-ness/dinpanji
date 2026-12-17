import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { finishedIn, READ_LEVELS, shelves, type Book, type BookStatus } from '@/core/reading/reading';
import type { BookHit } from '@/core/reading/search';
import { AreaStrings } from '@/i18n/AreaStrings';
import { aimFor, quarterKey } from '@/core/compass/compass';
import { addBook, removeBook, removeHighlight, setBookStatus, setHighlightAim, setReadLevel } from '@/store/actions';
import { useAims, useAppStore, useAreas, useBooks, useCompassOn, useHighlights, useReadDays, useToday } from '@/store/hooks';
import { Button, Card, Chips, Choice, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { HighlightForm } from './Highlight';
import { LineToTask } from './LineToTask';
import { BookField } from './BookField';
import { LogReading } from './LogReading';
import { RecallCard } from './RecallCard';
import { celebrate } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { Fold } from '@/ui/today/Fold';
import { space, type } from '@/ui/tokens';

/** When a book is added, read outside render. */
const stamp = () => Date.now();
const NONE: BookHit = { title: '', author: '' };

/** A book to read one day, or one already finished. Books being read come from logging. */
function AddBook() {
  const { t } = useTranslation();
  const store = useAppStore();
  const today = useToday();
  const [book, setBook] = useState<BookHit>(NONE);
  const add = (status: BookStatus) => {
    if (addBook(store, book.title, book.author, status, today, stamp())) setBook(NONE);
  };
  return (
    <Card>
      <BookField label={t('reading.title_')} value={book} onChange={setBook} />
      <Button label={t('reading.addLater')} disabled={!book.title.trim()} onPress={() => add('later')} />
      <Button kind="quiet" label={t('reading.addDone')} disabled={!book.title.trim()} onPress={() => add('done')} />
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
      {book.status === 'done' ? null : (
        <Fold label={t('reading.level.ask')} detail={book.level ? t(`reading.level.${book.level}.name`) : undefined}>
          <Choice
            name={t('reading.level.ask')}
            options={READ_LEVELS.map((l) => ({ value: l, label: t(`reading.level.${l}.name`) }))}
            value={book.level ?? ''}
            onChange={(l) => l && setReadLevel(store, book.id, l)}
          />
          <Text style={[type.body, { color: colors.text }]}>{t(`reading.level.${book.level ?? 'none'}.about`)}</Text>
        </Fold>
      )}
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
  const [open, setOpen] = useState<'line' | 'book' | null>(null);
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
  const compassOn = useCompassOn();
  const aims = useAims();
  const aim = compassOn ? aimFor(aims, quarterKey(today)) : null;
  const year = today.slice(0, 4);
  const doneThisYear = finishedIn(books, year);

  const shelfOf = (list: Book[]) => (
    <Card>
      {list.map((b) => (
        <BookRow key={b.id} book={b} days={daysByBook.get(b.id) ?? 0} />
      ))}
    </Card>
  );

  return (
    <Screen back title={t('reading.title')} scene="reading" say={t('scene.reading')} info={t('reading.intro')}>
      <LogReading reading={shelf.reading} today={today} />
      <RecallCard today={today} />

      {shelf.reading.length > 0 ? <SectionTitle>{t('reading.now')}</SectionTitle> : null}
      {shelf.reading.length > 0 ? shelfOf(shelf.reading) : null}

      {open === 'line' && shelf.reading.length > 0 ? (
        <>
          <SectionTitle info={t('reading.keepHint')}>{t('reading.keepTitle')}</SectionTitle>
          <Card>
            <HighlightForm books={shelf.reading} today={today} />
          </Card>
        </>
      ) : null}
      {open === 'book' ? <AddBook /> : null}
      <View style={styles.more}>
        {shelf.reading.length > 0 && open !== 'line' ? (
          <Button kind="quiet" label={t('reading.keepTitle')} onPress={() => setOpen('line')} />
        ) : null}
        {open !== 'book' ? <Button kind="quiet" label={t('reading.addTitle')} onPress={() => setOpen('book')} /> : null}
      </View>

      {shelf.later.length > 0 ? <SectionTitle>{t('reading.later')}</SectionTitle> : null}
      {shelf.later.length > 0 ? shelfOf(shelf.later) : null}

      {shelf.done.length > 0 ? (
        <>
          <SectionTitle>{t('reading.done')}</SectionTitle>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {t('reading.thisYear', { count: doneThisYear, n: f.number(doneThisYear), year: f.digits(Number(year)) })}
          </Text>
          {shelfOf(shelf.done)}
        </>
      ) : null}

      {recent.length > 0 ? (
        <>
          <SectionTitle>{t('reading.highlights')}</SectionTitle>
          <Card>
            {recent.map((h) => (
              <View key={h.id} style={styles.book}>
                <Text style={[type.caption, { color: colors.textMuted }]}>
                  {[f.shortDate(h.day), titles.get(h.bookId) ?? '', areaNames.get(h.areaId) ?? ''].filter(Boolean).join(' · ')}
                </Text>
                {h.text ? <Text style={[type.body, { color: colors.text }]}>{`“${h.text}”`}</Text> : null}
                {h.note ? <Text style={[type.body, { color: colors.textMuted }]}>{h.note}</Text> : null}
                {aim ? (
                  <Chips
                    options={[{ value: aim.period, label: t('reading.forAim', { aim: aim.text }) }]}
                    selected={h.aim ? [h.aim] : []}
                    onToggle={(period) => setHighlightAim(store, h.id, h.aim === period ? '' : period)}
                  />
                ) : null}
                <View style={styles.row}>
                  <LineToTask text={h.text || h.note} />
                  <Button kind="quiet" label={t('common.remove')} onPress={() => removeHighlight(store, h.id)} />
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  book: { gap: space.xs },
  more: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
});

export function ReadingScreen() {
  return (
    <AreaStrings>
      <ReadingScreenBody />
    </AreaStrings>
  );
}
