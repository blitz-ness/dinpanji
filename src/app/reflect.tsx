import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { lifeWeeks, LIFE_YEARS, MAX_UNDONE_LENGTH } from '@/core/reflect/reflect';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addUndone, removeUndone, setBirthYear } from '@/store/actions';
import { useAppStore, useBirthYear, useReflections, useToday, useUndone } from '@/store/hooks';
import { Button, Card, Field, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { Question } from '@/ui/reflect/Question';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

function LifeInWeeks() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const birthYear = useBirthYear();
  const [draft, setDraft] = useState('');
  const weeks = lifeWeeks(birthYear, today);

  if (!weeks) {
    const save = () => setBirthYear(store, Number(draft), today);
    return (
      <>
        <Field
          label={t('reflect.birthYear')}
          value={draft}
          onChangeText={setDraft}
          keyboardType="number-pad"
          maxLength={4}
          onSubmitEditing={save}
        />
        <Button label={t('reflect.birthSave')} disabled={draft.length !== 4} onPress={save} />
      </>
    );
  }
  return (
    <>
      <Text style={[type.body, { color: colors.text }]}>
        {t('reflect.weeksLived', { lived: f.number(weeks.lived), left: f.number(weeks.total - weeks.lived) })}
      </Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('reflect.yearsA11y', { lived: f.number(weeks.years), total: f.number(LIFE_YEARS) })}
        style={styles.grid}
      >
        {Array.from({ length: LIFE_YEARS }, (_, i) => (
          <View
            key={i}
            style={[
              styles.year,
              {
                borderColor: colors.border,
                backgroundColor: i < weeks.years ? colors.accent : i === weeks.years ? colors.surfaceMuted : 'transparent',
              },
            ]}
          />
        ))}
      </View>
      <Button kind="quiet" label={t('reflect.birthForget')} onPress={() => setBirthYear(store, 0, today)} />
    </>
  );
}

function ReflectScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const reflections = useReflections();
  const undone = useUndone();
  const [draft, setDraft] = useState('');
  const past = useMemo(
    () =>
      reflections
        .filter((r) => r.day < today)
        .reverse()
        .slice(0, 14),
    [reflections, today],
  );

  const add = () => {
    if (addUndone(store, draft, Date.now())) setDraft('');
  };

  return (
    <Screen back title={t('reflect.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('reflect.intro')}</Text>

      <Card>
        <Question today={today} />
      </Card>

      <SectionTitle>{t('reflect.undone')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('reflect.undoneHint')}</Text>
        {undone.map((u) => (
          <View key={u.id} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>{u.text}</Text>
            <Button kind="quiet" label={t('common.remove')} onPress={() => removeUndone(store, u.id)} />
          </View>
        ))}
        <Field
          label={t('reflect.undoneAdd')}
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_UNDONE_LENGTH}
          placeholder={t('reflect.undonePlaceholder')}
          returnKeyType="done"
          blurOnSubmit={false}
          onSubmitEditing={add}
        />
        <Button label={t('reflect.undoneButton')} disabled={!draft.trim()} onPress={add} />
      </Card>

      <SectionTitle>{t('reflect.weeks')}</SectionTitle>
      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('reflect.weeksHint')}</Text>
        <LifeInWeeks />
      </Card>

      <SectionTitle>{t('reflect.past')}</SectionTitle>
      <Card>
        {past.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('reflect.nonePast')}</Text> : null}
        {past.map((r) => (
          <View key={r.day} style={styles.past}>
            <Text style={[type.caption, { color: colors.textMuted }]}>{`${f.longDate(r.day)} · ${t(`reflect.prompt.${r.prompt}`)}`}</Text>
            <Text style={[type.body, { color: colors.text }]}>{r.text}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flex: 1, minWidth: 160 },
  past: { gap: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, maxWidth: 10 * 22 },
  year: { width: 18, height: 18, borderRadius: 3, borderWidth: 1 },
});

export default function ReflectScreen() {
  return (
    <AreaStrings>
      <ReflectScreenBody />
    </AreaStrings>
  );
}
