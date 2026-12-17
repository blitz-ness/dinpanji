import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { answerRecall, dueRecalls, recallHint } from '@/core/reading/recall';
import { markRecalled } from '@/store/actions';
import { useAppStore, useBooks, useHighlights } from '@/store/hooks';

import { Button, Card, Info } from '../components';
import { useFormat } from '../format';
import { tick } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** Asks about a line you kept before showing it. Only there on days one comes back. */
export function RecallCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const highlights = useHighlights();
  const books = useBooks();
  const due = useMemo(() => dueRecalls(highlights, today), [highlights, today]);
  const [shown, setShown] = useState('');
  const [days, setDays] = useState(0);
  const h = due[0];
  if (!h && !days) return null;

  const answer = (remembered: boolean) => {
    if (!h) return;
    const next = answerRecall(h, remembered, today);
    markRecalled(store, h.id, next.seenOn, next.step);
    setDays(next.days);
    tick();
  };

  const body = [type.body, { color: colors.text }];
  const muted = [type.caption, { color: colors.textMuted }];
  const hint = h ? recallHint(h.text || h.note) : '';
  return (
    <Card>
      {days ? (
        <Text accessibilityLiveRegion="polite" style={muted}>
          {t('recall.back', { n: f.number(days), count: days })}
        </Text>
      ) : null}
      {h ? (
        <>
          <View style={styles.row}>
            <Text style={[type.heading, styles.title, { color: colors.text }]}>{t('recall.title')}</Text>
            <Info title={t('recall.title')} text={t('recall.info')} />
          </View>
          <Text style={muted}>{[books.find((b) => b.id === h.bookId)?.title, f.shortDate(h.day)].filter(Boolean).join(' · ')}</Text>
          {shown === h.id ? (
            <>
              {h.text ? <Text style={body}>{`“${h.text}”`}</Text> : null}
              {h.note ? <Text style={[type.body, { color: colors.textMuted }]}>{h.note}</Text> : null}
              <Button label={t('recall.yes')} onPress={() => answer(true)} />
              <Button kind="quiet" label={t('recall.no')} onPress={() => answer(false)} />
            </>
          ) : (
            <>
              <Text style={body}>{hint ? `“${hint}” ${t('recall.rest')}` : t('recall.what')}</Text>
              <Button label={t('recall.show')} onPress={() => setShown(h.id)} />
            </>
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  title: { flexShrink: 1 },
});
