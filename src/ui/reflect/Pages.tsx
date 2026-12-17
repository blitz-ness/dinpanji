import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { MAX_PAGE_LENGTH, pageStart, wordCount } from '@/core/reflect/pages';
import { useToday } from '@/store/hooks';
import { pageDays, readPage, writePage } from '@/store/pages';

import { Button, Card, Field, SectionTitle } from '../components';
import { confirm } from '../confirm';
import { useFormat } from '../format';
import { shareText } from '../share';
import { useColors } from '../theme';
import { Fold } from '../today/Fold';
import { space, type } from '../tokens';

const SHOWN = 30;

/** Today's page. Every change is kept at once, so closing the app right after the last word loses nothing. */
function TodayPage({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const [text, setText] = useState(() => readPage(today).text);
  const [failed, setFailed] = useState(false);

  const change = (next: string) => {
    setText(next);
    setFailed(!writePage(today, next));
  };

  const words = wordCount(text);
  return (
    <Card>
      <Field
        tall
        label={t('pages.label')}
        placeholder={t('pages.placeholder')}
        value={text}
        onChangeText={change}
        maxLength={MAX_PAGE_LENGTH}
        multiline
        error={failed ? t('pages.failed') : undefined}
      />
      {words > 0 && !failed ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('pages.words', { n: f.number(words), count: words })}</Text>
      ) : null}
    </Card>
  );
}

export function Pages() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const today = useToday();
  const [days, setDays] = useState(() => pageDays());
  // shortcut: only the newest pages are listed; add a "show older" button once someone has more than a month of them.
  const past = days.filter((d) => d !== today).slice(0, SHOWN);

  const remove = async (day: DayKey) => {
    if (!(await confirm(t('pages.removeTitle'), t('pages.removeBody'), t('common.remove'), t('common.cancel')))) return;
    writePage(day, '');
    setDays(pageDays());
  };

  return (
    <>
      <TodayPage key={today} today={today} />
      {past.length > 0 ? <SectionTitle>{t('pages.past')}</SectionTitle> : null}
      {past.length > 0 ? (
        <Card>
          {past.map((day) => {
            const { text } = readPage(day);
            return (
              <Fold key={day} label={f.longDate(day)} detail={pageStart(text)}>
                <Text selectable style={[type.body, { color: colors.text }]}>
                  {text}
                </Text>
                <View style={styles.row}>
                  <Button kind="quiet" label={t('pages.share')} onPress={() => void shareText(text)} />
                  <Button kind="quiet" label={t('common.remove')} onPress={() => void remove(day)} />
                </View>
              </Fold>
            );
          })}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
