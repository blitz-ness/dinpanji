import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_TITLE, type Book } from '@/core/reading/reading';
import { bookNamed, bookSearchUrl, mergeHits, ownHits, parseBookHits, type BookHit } from '@/core/reading/search';
import { useBooks } from '@/store/hooks';

import { Field } from '../components';
import { useColors } from '../theme';
import { minTouchTarget, radius, space, type } from '../tokens';

const PAUSE_MS = 400;

/** Books found online for what is typed, once the typing pauses. Offline or on an error there are simply none. */
function useFound(typed: string, search: boolean): BookHit[] {
  const [found, setFound] = useState<{ url: string; hits: BookHit[] } | null>(null);
  const url = search ? bookSearchUrl(typed) : null;
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      fetch(url, { signal: abort.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => setFound({ url, hits: parseBookHits(json) }))
        .catch(() => undefined);
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [url]);
  // The last answer stays up while the next word is typed, so the list doesn't flicker.
  return url && found ? found.hits : [];
}

/** A book's name with suggestions under it: your own books first, then ones found online. */
export function BookField({ label, value, onChange }: { label: string; value: BookHit; onChange: (book: BookHit) => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const books: Book[] = useBooks();
  // Picking one, or a name already on the shelf, needs no suggestions.
  const [typing, setTyping] = useState(false);
  const open = typing && !bookNamed(books, value.title);
  const found = useFound(value.title, open);
  const hits = useMemo(() => (open ? mergeHits(ownHits(books, value.title), found) : []), [open, books, value.title, found]);
  return (
    <View style={styles.wrap}>
      <Field
        label={label}
        placeholder={t('reading.optional')}
        value={value.title}
        onChangeText={(title) => {
          setTyping(true);
          onChange({ title, author: '' });
        }}
        maxLength={MAX_TITLE}
        autoCorrect={false}
      />
      {hits.length > 0 ? (
        <View style={[styles.hits, { backgroundColor: colors.surfaceMuted }]} accessibilityLabel={t('reading.suggestions')}>
          {hits.map((h) => (
            <Pressable
              key={`${h.title}|${h.author}`}
              accessibilityRole="button"
              onPress={() => {
                setTyping(false);
                onChange(h);
              }}
              style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[type.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                {h.title}
              </Text>
              {h.author ? (
                <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
                  {h.author}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : value.author ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{value.author}</Text>
      ) : null}
      {open ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('reading.source')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  hits: { borderRadius: radius.md, paddingVertical: space.xs },
  hit: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm },
});
