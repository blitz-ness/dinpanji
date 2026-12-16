import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '@/core/dates';
import { MAX_REFLECTION_LENGTH, promptFor } from '@/core/reflect/reflect';
import { setReflection } from '@/store/actions';
import { useAppStore, useReflections } from '@/store/hooks';

import { Button, Field } from '../components';
import { celebrate } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** The day's question and its answer: a field until saved, then the answer with a way to change it. */
export function Question({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const saved = useReflections().find((r) => r.day === today);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const prompt = saved?.prompt ?? promptFor(today);

  const save = () => {
    setReflection(store, today, draft);
    if (!saved) celebrate({ kind: 'done', emoji: '✍️', name: t('nav.reflect') });
    setEditing(false);
  };

  return (
    <View style={styles.box}>
      <Text style={[type.heading, { color: colors.text }]}>{t(`reflect.prompt.${prompt}`)}</Text>
      {saved && !editing ? (
        <>
          <Text style={[type.body, { color: colors.text }]}>{saved.text}</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('reflect.saved')}</Text>
          <Button
            kind="quiet"
            label={t('reflect.edit')}
            onPress={() => {
              setDraft(saved.text);
              setEditing(true);
            }}
          />
        </>
      ) : (
        <>
          <Field label={t('reflect.answer')} value={draft} onChangeText={setDraft} maxLength={MAX_REFLECTION_LENGTH} multiline />
          <Button kind="primary" label={t('reflect.save')} disabled={!draft.trim() && !saved} onPress={save} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: space.sm } });
