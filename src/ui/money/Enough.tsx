import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { MAX_NOTE_TEXT } from '@/core/notes/notes';
import { useAppStore, useToday } from '@/store/hooks';
import { setEnough, useNotes } from '@/store/notes';

import { Button, Card, Field } from '../components';
import { useColors } from '../theme';
import { type } from '../tokens';

export function useEnough(): string {
  return useNotes().find((n) => n.kind === 'enough')?.text ?? '';
}

/** What is enough for you, in a line (The Psychology of Money). The month's look back shows it again. */
export function Enough() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const saved = useEnough();
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null && saved)
    return (
      <Card>
        <Text style={[type.heading, { color: colors.text }]}>{saved}</Text>
        <Button kind="quiet" label={t('enough.edit')} onPress={() => setDraft(saved)} />
      </Card>
    );
  const value = draft ?? '';
  return (
    <Card>
      <Field label={t('enough.label')} hint={t('enough.hint')} value={value} onChangeText={setDraft} maxLength={MAX_NOTE_TEXT} multiline />
      <Button
        label={t('money.save')}
        disabled={value.trim() === saved}
        onPress={() => {
          setEnough(store, value, today);
          setDraft(null);
        }}
      />
    </Card>
  );
}
