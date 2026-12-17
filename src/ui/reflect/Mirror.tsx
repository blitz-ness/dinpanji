import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useToday } from '@/store/hooks';
import { addMirror, MAX_STEP, MAX_TRUTH, readMirror, removeMirror, toggleMirror } from '@/store/mirror';

import { Button, Card, Field } from '../components';
import { confirm } from '../confirm';
import { useFormat } from '../format';
import { celebrate } from '../motion';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** Something true you have been avoiding, and one step about it. Kept on this device only. */
export function Mirror() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const today = useToday();
  const [lines, setLines] = useState(readMirror);
  const [truth, setTruth] = useState('');
  const [step, setStep] = useState('');
  const [failed, setFailed] = useState(false);

  const save = () => {
    const ok = addMirror(today, truth, step, Date.now());
    setFailed(!ok);
    if (!ok) return;
    setTruth('');
    setStep('');
    setLines(readMirror());
  };
  const remove = async (id: number) => {
    if (!(await confirm(t('mirror.removeTitle'), t('pages.removeBody'), t('common.remove'), t('common.cancel')))) return;
    removeMirror(id);
    setLines(readMirror());
  };

  return (
    <>
      <Card>
        <Field
          label={t('mirror.truth')}
          placeholder={t('mirror.truthExample')}
          value={truth}
          onChangeText={setTruth}
          maxLength={MAX_TRUTH}
          multiline
          error={failed ? t('mirror.failed') : undefined}
        />
        {truth.trim() ? (
          <>
            <Field
              label={t('mirror.step')}
              placeholder={t('mirror.stepExample')}
              value={step}
              onChangeText={setStep}
              maxLength={MAX_STEP}
            />
            <Button kind="primary" label={t('reflect.save')} onPress={save} />
          </>
        ) : null}
      </Card>
      {lines.map((line) => (
        <Card key={line.id}>
          <Text style={[type.caption, { color: colors.textMuted }]}>{f.longDate(line.day)}</Text>
          <Text style={[type.body, { color: line.done ? colors.textMuted : colors.text }]}>{line.truth}</Text>
          {line.step ? <Text style={[type.heading, { color: line.done ? colors.textMuted : colors.text }]}>{line.step}</Text> : null}
          <View style={styles.row}>
            <Button
              kind={line.done ? 'quiet' : undefined}
              label={t(line.done ? 'mirror.undo' : 'mirror.did')}
              onPress={() => {
                toggleMirror(line.id);
                setLines(readMirror());
                // The words stay off the celebration: someone may be looking over your shoulder.
                if (!line.done) celebrate({ kind: 'done', emoji: '💪' });
              }}
            />
            <Button kind="quiet" label={t('common.remove')} onPress={() => void remove(line.id)} />
          </View>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
