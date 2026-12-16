/**
 * The notebook parts of the reflection screen: wins, worries, energy,
 * frictions and the look back at each season. Each part is one short list
 * with one field, so writing something takes a tap and a few words.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dayRange, type DayKey } from '@/core/dates';
import { isDoneOn, logFor } from '@/core/habits/log';
import { energyRecent, energyTop, MAX_ENERGY_TEXT, MAX_NOTE_TEXT, notesOf, type EnergySide, type Note } from '@/core/notes/notes';
import { lookBackDue, previousSeason, seasonOf, type SeasonSpan } from '@/core/seasons/seasons';
import { addPlanItem } from '@/store/actions';
import { useAppStore, useHabits, useLogs, usePlanOn, useReflections, useToday } from '@/store/hooks';
import { addEnergy, addFriction, addWin, addWorry, removeNote, setSeasonLookBack, toggleNoteDone, useNotes } from '@/store/notes';
import { Button, Card, Chips, Field } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { PetSays } from '../pet/PetSays';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

/** A field that adds on Enter, or with the button that shows once there is text, and keeps the keyboard up for the next one. */
export function QuickAdd({
  label,
  placeholder,
  max,
  onAdd,
}: {
  label: string;
  placeholder?: string;
  max: number;
  onAdd: (text: string) => boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const add = () => {
    if (draft.trim() && onAdd(draft)) setDraft('');
  };
  return (
    <>
      <Field
        label={label}
        placeholder={placeholder}
        value={draft}
        onChangeText={setDraft}
        maxLength={max}
        returnKeyType="done"
        blurOnSubmit={false}
        onSubmitEditing={add}
      />
      {draft.trim() ? <Button kind="primary" label={t('reflect.undoneButton')} onPress={add} /> : null}
    </>
  );
}

/** One note in a list; a tap on the text toggles it done where that means something, the small button removes it. */
function NoteRow({ note, toggle, extra }: { note: Note; toggle?: boolean; extra?: React.ReactNode }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const text = (
    <Text style={[type.body, { color: note.done ? colors.textMuted : colors.text }, note.done ? styles.doneText : null]}>{note.text}</Text>
  );
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        {toggle ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: note.done }}
            onPress={() => toggleNoteDone(store, note.id)}
            hitSlop={6}
          >
            {text}
          </Pressable>
        ) : (
          text
        )}
        <Text style={[type.caption, { color: colors.textMuted }]}>{f.shortDate(note.day)}</Text>
      </View>
      {extra}
      <Button kind="quiet" label={t('common.remove')} onPress={() => removeNote(store, note.id)} />
    </View>
  );
}

function Empty({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[type.caption, { color: colors.textMuted }]}>{text}</Text>;
}

export function Wins() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const wins = notesOf(useNotes(), 'win');
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.wins.hint')}</Text>
      <QuickAdd
        label={t('notebook.wins.add')}
        placeholder={t('notebook.wins.placeholder')}
        max={MAX_NOTE_TEXT}
        onAdd={(text) => {
          const ok = addWin(store, text, today) !== null;
          if (ok) celebrate();
          return ok;
        }}
      />
      {wins.length === 0 ? <PetSays text={t('notebook.wins.none')} /> : null}
      {wins.slice(0, 30).map((n) => (
        <NoteRow key={n.id} note={n} />
      ))}
    </Card>
  );
}

export function Worries() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const planOn = usePlanOn();
  const [draft, setDraft] = useState('');
  const worries = notesOf(useNotes(), 'worry');
  const mine = worries.filter((n) => n.tag === 'mine');
  const notMine = worries.filter((n) => n.tag === 'not').slice(0, 10);
  const sort = (side: 'mine' | 'not') => {
    if (addWorry(store, draft, side, today)) setDraft('');
  };
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.worries.hint')}</Text>
      <Field label={t('notebook.worries.add')} value={draft} onChangeText={setDraft} maxLength={MAX_NOTE_TEXT} />
      <View style={styles.buttons}>
        <Button label={t('notebook.worries.mine')} disabled={!draft.trim()} onPress={() => sort('mine')} style={styles.grow} />
        <Button label={t('notebook.worries.not')} disabled={!draft.trim()} onPress={() => sort('not')} style={styles.grow} />
      </View>
      {mine.length > 0 ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.worries.mineList')}</Text> : null}
      {mine.map((n) => (
        <NoteRow
          key={n.id}
          note={n}
          toggle
          extra={
            planOn && !n.done ? (
              <Button
                kind="quiet"
                label={t('notebook.worries.toPlan')}
                onPress={() => {
                  if (addPlanItem(store, n.text, '', Date.now())) toggleNoteDone(store, n.id);
                }}
              />
            ) : undefined
          }
        />
      ))}
      {notMine.length > 0 ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.worries.notList')}</Text> : null}
      {notMine.map((n) => (
        <NoteRow key={n.id} note={{ ...n, done: true }} />
      ))}
    </Card>
  );
}

export function Energy() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const notes = useNotes();
  const [side, setSide] = useState<EnergySide>('give');
  const top = useMemo(() => energyTop(notes, today), [notes, today]);
  const recent = useMemo(() => energyRecent(notes, side), [notes, side]);
  const todays = notesOf(notes, 'energy').filter((n) => n.day === today);
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.energy.hint')}</Text>
      <Chips
        radio
        options={(['give', 'drain'] as const).map((s) => ({ value: s, label: t(`notebook.energy.${s}`) }))}
        selected={[side]}
        onToggle={setSide}
      />
      {recent.length > 0 ? (
        <Chips
          label={t('notebook.energy.again')}
          options={recent.map((r) => ({ value: r, label: r }))}
          selected={[]}
          onToggle={(text) => addEnergy(store, text, side, today)}
        />
      ) : null}
      <QuickAdd
        key={side}
        label={t('notebook.energy.add')}
        max={MAX_ENERGY_TEXT}
        onAdd={(text) => addEnergy(store, text, side, today) !== null}
      />
      {todays.map((n) => (
        <View key={n.id} style={styles.row}>
          <Text style={[type.body, styles.grow, { color: colors.text }]}>{`${n.tag === 'give' ? '⬆' : '⬇'} ${n.text}`}</Text>
          <Button kind="quiet" label={t('common.remove')} onPress={() => removeNote(store, n.id)} />
        </View>
      ))}
      {(['give', 'drain'] as const).map((s) =>
        top[s].length > 0 ? (
          <View key={s} style={styles.top}>
            <Text style={[type.caption, { color: colors.textMuted }]}>{t(`notebook.energy.top.${s}`)}</Text>
            {top[s].map((c) => (
              <Text key={c.text} style={[type.body, { color: colors.text }]}>
                {t('notebook.energy.times', { text: c.text, n: f.number(c.count), count: c.count })}
              </Text>
            ))}
          </View>
        ) : null,
      )}
    </Card>
  );
}

export function Frictions() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const all = notesOf(useNotes(), 'friction');
  const open = all.filter((n) => !n.done);
  const fixed = all.filter((n) => n.done).slice(0, 10);
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.frictions.hint')}</Text>
      <QuickAdd
        label={t('notebook.frictions.add')}
        placeholder={t('notebook.frictions.placeholder')}
        max={MAX_NOTE_TEXT}
        onAdd={(text) => addFriction(store, text, today) !== null}
      />
      {open.length === 0 ? <Empty text={t('notebook.frictions.none')} /> : null}
      {open.map((n) => (
        <NoteRow key={n.id} note={n} toggle />
      ))}
      {fixed.length > 0 ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('notebook.frictions.fixed')}</Text> : null}
      {fixed.map((n) => (
        <NoteRow key={n.id} note={n} toggle />
      ))}
    </Card>
  );
}

/** What a season held: days with at least one habit done, evening answers and wins. */
function useSeasonCounts(span: SeasonSpan, today: DayKey) {
  const habits = useHabits();
  const logs = useLogs();
  const reflections = useReflections();
  const notes = useNotes();
  return useMemo(() => {
    const to = span.to < today ? span.to : today;
    const days = span.from <= to ? dayRange(span.from, to) : [];
    const active = days.filter((d) => habits.some((h) => isDoneOn(h, logFor(logs, h.id), d))).length;
    const answers = reflections.filter((r) => r.day >= span.from && r.day <= to).length;
    const wins = notes.filter((n) => n.kind === 'win' && n.day >= span.from && n.day <= to).length;
    return { days: days.length, active, answers, wins };
  }, [span, today, habits, logs, reflections, notes]);
}

export function Seasons() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const notes = useNotes();
  const span = lookBackDue(today) ?? previousSeason(today);
  const now = seasonOf(today);
  const counts = useSeasonCounts(span, today);
  const saved = notes.find((n) => n.kind === 'season' && n.tag === span.key);
  const [draft, setDraft] = useState<string | null>(null);
  const past = notesOf(notes, 'season').filter((n) => n.tag !== span.key);
  const name = (key: string) => t(`notebook.seasons.name.${key.slice(5)}`);

  return (
    <>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {t('notebook.seasons.now', { name: name(now.key), to: f.shortDate(now.to) })}
        </Text>
        <Text style={[type.heading, { color: colors.text }]}>{t('notebook.seasons.title', { name: name(span.key) })}</Text>
        <Text style={[type.body, { color: colors.text }]}>
          {t('notebook.seasons.counts', {
            active: f.number(counts.active),
            days: f.number(counts.days),
            answers: f.number(counts.answers),
            wins: f.number(counts.wins),
          })}
        </Text>
        {saved && draft === null ? (
          <>
            <Text style={[type.body, { color: colors.text }]}>{saved.text}</Text>
            <Button kind="quiet" label={t('compass.change')} onPress={() => setDraft(saved.text)} />
          </>
        ) : (
          <>
            <Field
              label={t('notebook.seasons.question')}
              hint={t('notebook.seasons.hint')}
              value={draft ?? ''}
              onChangeText={setDraft}
              maxLength={MAX_NOTE_TEXT}
              multiline
            />
            <Button
              kind="primary"
              label={t('reflect.save')}
              disabled={!(draft ?? '').trim() && !saved}
              onPress={() => {
                setSeasonLookBack(store, span.key, draft ?? '', today);
                setDraft(null);
              }}
            />
          </>
        )}
      </Card>
      {past.map((n) => (
        <Card key={n.id} muted>
          <Text style={[type.caption, { color: colors.textMuted }]}>{`${name(n.tag)} ${f.digits(Number(n.tag.slice(0, 4)))}`}</Text>
          <Text style={[type.body, { color: colors.text }]}>{n.text}</Text>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 140 },
  top: { gap: space.xs },
  doneText: { textDecorationLine: 'line-through' },
});
