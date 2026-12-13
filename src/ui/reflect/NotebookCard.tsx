import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { LOW_MOOD } from '@/core/daylog/daylog';
import { winFor } from '@/core/notes/notes';
import { lookBackDue } from '@/core/seasons/seasons';
import { useDayLogs } from '@/store/hooks';
import { useNotes } from '@/store/notes';

import { Button, Card } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';

/**
 * On Today, only when it helps: one of your wins on a day you checked in
 * low, and the look back in the first days of a new season.
 */
export function NotebookCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const notes = useNotes();
  const mood = useDayLogs().find((d) => d.day === today)?.mood ?? 0;
  const win = mood > 0 && mood <= LOW_MOOD ? winFor(notes, today) : null;
  const season = lookBackDue(today);
  const seasonDue = season !== null && !notes.some((n) => n.kind === 'season' && n.tag === season.key);
  if (!win && !seasonDue) return null;
  return (
    <>
      {win ? (
        <Card>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.winCard', { day: f.shortDate(win.day) })}</Text>
          <Text style={[type.heading, { color: colors.text }]}>{win.text}</Text>
        </Card>
      ) : null}
      {seasonDue && season ? (
        <Card>
          <Text style={[type.body, { color: colors.text }]}>
            {t('notebook.seasons.card', { name: t(`notebook.seasons.name.${season.season}`) })}
          </Text>
          <Button label={t('notebook.seasons.open')} onPress={() => router.push('/reflect?section=seasons')} />
        </Card>
      ) : null}
    </>
  );
}
