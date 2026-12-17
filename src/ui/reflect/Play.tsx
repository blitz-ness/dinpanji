import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { dateOfWeek, MAX_NOTE_TEXT, playedInWeek } from '@/core/notes/notes';
import { useAppStore, useToday, useWeekStart } from '@/store/hooks';
import { addPlayed, setWeekDate, toggleNoteDone, useNotes } from '@/store/notes';

import { Button, Card, Chips, Field, SectionTitle } from '../components';
import { useDuration } from '../format';
import { celebrate } from '../motion';
import { OneLineNote, useOneLine } from '../OneLineNote';
import { useColors } from '../theme';
import { TimePick } from '../time/TimePick';
import { space, type } from '../tokens';

const IDEAS = ['museum', 'market', 'river', 'shop', 'film'] as const;
const QUICK = [30, 60, 120] as const;

/** One outing alone a week (The Artist's Way). */
function Outing() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const weekStart = useWeekStart();
  const date = dateOfWeek(useNotes(), today, weekStart);
  const [draft, setDraft] = useState<string | null>(null);

  if (date && draft === null)
    return (
      <Card>
        <Text style={[type.heading, { color: colors.text }]}>{date.text}</Text>
        {date.done ? <Text style={[type.body, { color: colors.textMuted }]}>{t('outing.done')}</Text> : null}
        <View style={styles.row}>
          <Button
            kind={date.done ? 'quiet' : undefined}
            label={t(date.done ? 'mirror.undo' : 'outing.went')}
            onPress={() => {
              toggleNoteDone(store, date.id);
              if (!date.done) celebrate({ kind: 'done', emoji: '🎨', name: date.text });
            }}
          />
          {date.done ? null : <Button kind="quiet" label={t('enough.edit')} onPress={() => setDraft(date.text)} />}
        </View>
      </Card>
    );
  const value = draft ?? '';
  return (
    <Card>
      <Field
        label={t('outing.label')}
        placeholder={t('outing.placeholder')}
        value={value}
        onChangeText={setDraft}
        maxLength={MAX_NOTE_TEXT}
      />
      {value ? null : (
        <Chips
          options={IDEAS.map((i) => ({ value: i, label: t(`outing.idea.${i}`) }))}
          selected={[]}
          onToggle={(i) => setDraft(t(`outing.idea.${i}`))}
        />
      )}
      <Button
        label={t('money.save')}
        disabled={!date && !value.trim()}
        onPress={() => {
          setWeekDate(store, value, today, weekStart);
          setDraft(null);
        }}
      />
    </Card>
  );
}

/** Something absorbing done only for its own sake (Rest's deep play), and the time it got this week. */
function DeepPlay() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const store = useAppStore();
  const today = useToday();
  const week = playedInWeek(useNotes(), today, useWeekStart());
  const play = useOneLine('play');
  const todays = useNotes().some((n) => n.kind === 'played' && n.day === today);
  const [minutes, setMinutes] = useState(60);
  return (
    <>
      <OneLineNote kind="play" />
      {play ? (
        <Card>
          <Text accessibilityLiveRegion="polite" style={[type.bodyStrong, { color: colors.text }]}>
            {week > 0 ? t('play.week', { time: duration(week) }) : t('play.none')}
          </Text>
          <TimePick label={t('play.today')} value={minutes} onChange={setMinutes} quick={QUICK} min={5} max={240} />
          <View style={styles.row}>
            <Button
              label={t('play.add')}
              onPress={() => {
                addPlayed(store, today, minutes);
                celebrate({ kind: 'done', emoji: '🎸', name: play });
              }}
            />
            {todays ? <Button kind="quiet" label={t('play.clear')} onPress={() => addPlayed(store, today, 0)} /> : null}
          </View>
        </Card>
      ) : null}
    </>
  );
}

export function Play() {
  const { t } = useTranslation();
  return (
    <>
      <SectionTitle info={t('outing.info')}>{t('outing.title')}</SectionTitle>
      <Outing />
      <SectionTitle info={t('play.info')}>{t('play.title')}</SectionTitle>
      <DeepPlay />
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
