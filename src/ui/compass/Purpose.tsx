/**
 * Purpose on the life compass: an ikigai map (four questions and one line
 * that ties them), up to five values you choose to care about, and one hard
 * challenge for the year.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { IKIGAI_PARTS, ikigaiOf, MAX_NOTE_TEXT, MAX_VALUES, VALUE_KEYS, valuesOf, type IkigaiPart } from '@/core/notes/notes';
import { useAppStore, useToday } from '@/store/hooks';
import { setChallenge, setIkigai, toggleNoteDone, toggleValue, useNotes } from '@/store/notes';
import { Button, Card, Chips, Field, SectionTitle } from '@/ui/components';
import { celebrate } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

function Ikigai() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const notes = useNotes();
  const map = ikigaiOf(notes);
  const empty = IKIGAI_PARTS.every((p) => !map[p]);
  const [draft, setDraft] = useState<Record<IkigaiPart, string> | null>(null);

  if (draft) {
    const save = () => {
      store.transaction(() => {
        for (const p of IKIGAI_PARTS) setIkigai(store, p, draft[p], today);
      });
      setDraft(null);
    };
    return (
      <Card>
        {IKIGAI_PARTS.map((p) => (
          <Field
            key={p}
            label={t(`purpose.ikigai.${p}`)}
            hint={p === 'purpose' ? t('purpose.ikigai.purposeHint') : undefined}
            value={draft[p]}
            onChangeText={(v) => setDraft((d) => (d ? { ...d, [p]: v } : d))}
            maxLength={MAX_NOTE_TEXT}
          />
        ))}
        <View style={styles.buttons}>
          <Button kind="primary" label={t('compass.save')} onPress={save} style={styles.grow} />
          <Button kind="quiet" label={t('common.cancel')} onPress={() => setDraft(null)} />
        </View>
      </Card>
    );
  }

  if (empty) {
    return (
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('purpose.ikigai.intro')}</Text>
        <Button label={t('purpose.ikigai.start')} onPress={() => setDraft(map)} />
      </Card>
    );
  }

  return (
    <Card>
      {map.purpose ? <Text style={[type.heading, { color: colors.text }]}>{map.purpose}</Text> : null}
      {IKIGAI_PARTS.filter((p) => p !== 'purpose' && map[p]).map((p) => (
        <Text key={p} style={[type.caption, { color: colors.textMuted }]}>
          {`${t(`purpose.ikigai.short.${p}`)}: ${map[p]}`}
        </Text>
      ))}
      <Button kind="quiet" label={t('compass.change')} onPress={() => setDraft(map)} />
    </Card>
  );
}

function Values() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const chosen = valuesOf(useNotes());
  const full = chosen.length >= MAX_VALUES;
  return (
    <Card>
      <Chips
        label={t('purpose.values.hint', { n: MAX_VALUES })}
        options={VALUE_KEYS.filter((k) => !full || chosen.includes(k)).map((k) => ({ value: k, label: t(`purpose.values.key.${k}`) }))}
        selected={chosen}
        onToggle={(k) => toggleValue(store, k, today)}
      />
      {full ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('purpose.values.full')}</Text> : null}
    </Card>
  );
}

function Challenge() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const year = today.slice(0, 4);
  const note = useNotes().find((n) => n.kind === 'challenge' && n.tag === year);
  const [draft, setDraft] = useState<string | null>(null);

  if (draft !== null || !note) {
    const value = draft ?? '';
    const save = () => {
      setChallenge(store, year, value, today);
      setDraft(null);
    };
    return (
      <Card>
        <Field
          label={t('purpose.challenge.label')}
          hint={t('purpose.challenge.hint')}
          value={value}
          onChangeText={setDraft}
          maxLength={MAX_NOTE_TEXT}
          returnKeyType="done"
          onSubmitEditing={() => (value.trim() ? save() : undefined)}
        />
        {value.trim() || note ? (
          <View style={styles.buttons}>
            <Button kind="primary" label={t('compass.save')} disabled={!value.trim() && !note} onPress={save} style={styles.grow} />
            {note ? <Button kind="quiet" label={t('common.cancel')} onPress={() => setDraft(null)} /> : null}
          </View>
        ) : null}
      </Card>
    );
  }
  return (
    <Card muted={note.done}>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('purpose.challenge.label')}</Text>
      <Text style={[type.heading, { color: colors.text }, note.done ? styles.doneText : null]}>{note.text}</Text>
      <View style={styles.buttons}>
        <Button
          kind={note.done ? 'quiet' : 'secondary'}
          label={note.done ? t('compass.reopen') : t('purpose.challenge.did')}
          onPress={() => {
            toggleNoteDone(store, note.id);
            if (!note.done) celebrate({ kind: 'done', emoji: '🧭', name: note.text });
          }}
        />
        <Button kind="quiet" label={t('compass.change')} onPress={() => setDraft(note.text)} />
      </View>
    </Card>
  );
}

export function Purpose() {
  const { t } = useTranslation();
  return (
    <>
      <SectionTitle>{t('purpose.ikigai.title')}</SectionTitle>
      <Ikigai />
      <SectionTitle>{t('purpose.values.title')}</SectionTitle>
      <Values />
      <Challenge />
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1, flexShrink: 1 },
  doneText: { textDecorationLine: 'line-through' },
});
