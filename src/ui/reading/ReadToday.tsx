import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { readDayId, type Book } from '@/core/reading/reading';
import { setReadDay } from '@/store/actions';
import { useAppStore, useReadDays } from '@/store/hooks';

import { Button } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** Each book you're reading with a "Read today" switch. */
export function ReadToday({ books, today }: { books: Book[]; today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const read = new Set(useReadDays().map((d) => readDayId(d.bookId, d.day)));
  return (
    <>
      {books.map((b) => {
        const done = read.has(readDayId(b.id, today));
        return (
          <View key={b.id} style={styles.row}>
            <View style={styles.grow}>
              <Text style={[type.body, { color: colors.text }]}>{b.title}</Text>
              {b.author ? <Text style={[type.caption, { color: colors.textMuted }]}>{b.author}</Text> : null}
            </View>
            <Button
              kind={done ? 'quiet' : 'secondary'}
              label={done ? t('reading.readDone') : t('reading.readToday')}
              accessibilityHint={done ? t('reading.readUndoHint') : undefined}
              onPress={() => setReadDay(store, b.id, today, !done)}
            />
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
});
