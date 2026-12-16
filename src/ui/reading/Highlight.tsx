import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { MAX_HIGHLIGHT, MAX_HIGHLIGHT_NOTE, type Book } from '@/core/reading/reading';
import { addHighlight } from '@/store/actions';
import { useAppStore, useAreas, useCompassOn } from '@/store/hooks';

import { Button, Choice, Field } from '../components';
import { useColors } from '../theme';
import { type } from '../tokens';

/** Keep a line from a book and what it means to you; saving also marks the day as read. */
export function HighlightForm({ books, today, full = true }: { books: Book[]; today: DayKey; full?: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const compassOn = useCompassOn();
  const areas = useAreas();
  const [bookId, setBookId] = useState(books[0]?.id ?? '');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [areaId, setAreaId] = useState('');
  const [saved, setSaved] = useState(false);
  const book = books.find((b) => b.id === bookId) ?? books[0];
  if (!book) return null;

  const save = () => {
    if (addHighlight(store, book.id, today, text, note, areaId)) {
      setText('');
      setNote('');
      setSaved(true);
    }
  };

  return (
    <>
      {books.length > 1 ? (
        <Choice<string>
          label={t('reading.whichBook')}
          options={books.map((b) => ({ value: b.id, label: b.title }))}
          value={book.id}
          onChange={setBookId}
        />
      ) : null}
      <Field
        label={t('reading.highlight')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setSaved(false);
        }}
        maxLength={MAX_HIGHLIGHT}
        multiline
      />
      {full ? (
        <Field
          label={t('reading.note')}
          hint={t('reading.noteHint')}
          value={note}
          onChangeText={setNote}
          maxLength={MAX_HIGHLIGHT_NOTE}
          multiline
        />
      ) : null}
      {full && compassOn && areas.length > 0 ? (
        <Choice<string>
          label={t('reading.area')}
          options={[{ value: '', label: t('reading.noArea') }, ...areas.map((a) => ({ value: a.id, emoji: a.emoji, label: a.name }))]}
          value={areaId}
          onChange={setAreaId}
        />
      ) : null}
      <Button label={t('reading.keep')} disabled={!text.trim() && !note.trim()} onPress={save} />
      {saved ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('reading.kept')}</Text> : null}
    </>
  );
}
