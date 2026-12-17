import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { MAX_NOTE_TEXT, type OneLine } from '@/core/notes/notes';
import { useAppStore, useToday } from '@/store/hooks';
import { setOneLine, useNotes } from '@/store/notes';

import { Button, Card, Field } from './components';
import { useColors } from './theme';
import { type } from './tokens';

export function useOneLine(kind: OneLine): string {
  return useNotes().find((n) => n.kind === kind)?.text ?? '';
}

/** One question answered in a line and shown large from then on: what is enough (The Psychology of Money), what you want to do at 80 (Outlive), who you are becoming (The Miracle Morning), what you play (Rest). */
export function OneLineNote({ kind }: { kind: OneLine }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const saved = useOneLine(kind);
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null && saved)
    return (
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t(`${kind}.label`)}</Text>
        <Text style={[type.heading, { color: colors.text }]}>{saved}</Text>
        <Button kind="quiet" label={t(`${kind}.edit`)} onPress={() => setDraft(saved)} />
      </Card>
    );
  const value = draft ?? '';
  return (
    <Card>
      <Field
        label={t(`${kind}.label`)}
        hint={t(`${kind}.hint`)}
        value={value}
        onChangeText={setDraft}
        maxLength={MAX_NOTE_TEXT}
        multiline
      />
      <Button
        label={t('money.save')}
        disabled={value.trim() === saved}
        onPress={() => {
          setOneLine(store, kind, value, today);
          setDraft(null);
        }}
      />
    </Card>
  );
}
