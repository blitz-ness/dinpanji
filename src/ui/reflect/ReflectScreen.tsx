import { useLocalSearchParams } from 'expo-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { lifeWeeks, LIFE_YEARS, MAX_UNDONE_LENGTH } from '@/core/reflect/reflect';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addUndone, removeUndone, setBirthYear } from '@/store/actions';
import { useAppStore, useBirthYear, useReflections, useToday, useUndone } from '@/store/hooks';
import { Button, Card, Chips, Field, Screen, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { Question } from './Question';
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

// Loaded on demand with the other book notes; see ui/books.
const Morning = lazy(() => import('@/ui/books').then((m) => ({ default: m.Morning })));
const Mirror = lazy(() => import('@/ui/books').then((m) => ({ default: m.Mirror })));
const Play = lazy(() => import('@/ui/books').then((m) => ({ default: m.Play })));
const Pages = lazy(() => import('@/ui/books').then((m) => ({ default: m.Pages })));
const Wins = lazy(() => import('@/ui/books').then((m) => ({ default: m.Wins })));
const Worries = lazy(() => import('@/ui/books').then((m) => ({ default: m.Worries })));
const Energy = lazy(() => import('@/ui/books').then((m) => ({ default: m.Energy })));
const Frictions = lazy(() => import('@/ui/books').then((m) => ({ default: m.Frictions })));
const Seasons = lazy(() => import('@/ui/books').then((m) => ({ default: m.Seasons })));

const FIRST = ['tonight', 'morning', 'pages', 'wins', 'worries'] as const;
const SECTIONS = [...FIRST, 'play', 'mirror', 'energy', 'frictions', 'seasons', 'life'] as const;
type Section = (typeof SECTIONS)[number];
const MORE = 'more';
/** The parts with an explanation of their own, shown by the page's ⓘ. */
const HINTED: ReadonlySet<Section> = new Set(['morning', 'play', 'mirror', 'pages', 'wins', 'worries', 'energy', 'frictions', 'seasons']);
const isFirst = (v: Section) => (FIRST as readonly Section[]).includes(v);
const isSection = (v: unknown): v is Section => (SECTIONS as readonly unknown[]).includes(v);

function Tonight() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const today = useToday();
  const reflections = useReflections();
  const past = useMemo(
    () =>
      reflections
        .filter((r) => r.day < today)
        .reverse()
        .slice(0, 14),
    [reflections, today],
  );
  return (
    <>
      <Card>
        <Question today={today} />
      </Card>
      {past.length > 0 ? <SectionTitle>{t('reflect.past')}</SectionTitle> : null}
      {past.length > 0 ? (
        <Card>
          {past.map((r) => (
            <View key={r.day} style={styles.past}>
              <Text style={[type.caption, { color: colors.textMuted }]}>{`${f.longDate(r.day)} · ${t(`reflect.prompt.${r.prompt}`)}`}</Text>
              <Text style={[type.body, { color: colors.text }]}>{r.text}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </>
  );
}

function Life() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const undone = useUndone();
  const [draft, setDraft] = useState('');
  const add = () => {
    if (addUndone(store, draft, Date.now())) setDraft('');
  };
  return (
    <>
      <Card>
        {undone.map((u) => (
          <View key={u.id} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>{u.text}</Text>
            <Button kind="quiet" label={t('common.remove')} onPress={() => removeUndone(store, u.id)} />
          </View>
        ))}
        <Field
          label={t('reflect.undoneAdd')}
          hint={t('reflect.undoneHint')}
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_UNDONE_LENGTH}
          placeholder={t('reflect.undonePlaceholder')}
          returnKeyType="done"
          blurOnSubmit={false}
          onSubmitEditing={add}
        />
        {draft.trim() ? <Button kind="primary" label={t('reflect.undoneButton')} onPress={add} /> : null}
      </Card>
      <SectionTitle info={t('reflect.weeksHint')}>{t('reflect.weeks')}</SectionTitle>
      <Card>
        <LifeInWeeks />
      </Card>
    </>
  );
}

function ReflectScreenBody() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(() => (isSection(params.section) ? params.section : 'tonight'));
  const [all, setAll] = useState(() => !isFirst(section));

  return (
    <Screen
      back
      title={t('reflect.title')}
      scene="reflect"
      say={t('scene.reflect')}
      info={t(HINTED.has(section) ? `notebook.${section}.hint` : 'reflect.intro')}
    >
      {/* One part at a time keeps the screen short; each part is one tap away. */}
      <Card>
        <Chips<Section | typeof MORE>
          radio
          options={[...(all ? SECTIONS : FIRST), ...(all ? [] : ([MORE] as const))].map((s) => ({
            value: s,
            label: t(`notebook.section.${s}`),
          }))}
          selected={[section]}
          onToggle={(s) => (s === MORE ? setAll(true) : setSection(s))}
        />
      </Card>
      {section === 'tonight' ? <Tonight /> : null}
      <Suspense fallback={null}>
        {section === 'morning' ? <Morning /> : null}
        {section === 'play' ? <Play /> : null}
        {section === 'mirror' ? <Mirror /> : null}
        {section === 'pages' ? <Pages /> : null}
        {section === 'wins' ? <Wins /> : null}
        {section === 'worries' ? <Worries /> : null}
        {section === 'energy' ? <Energy /> : null}
        {section === 'frictions' ? <Frictions /> : null}
        {section === 'seasons' ? <Seasons /> : null}
      </Suspense>
      {section === 'life' ? <Life /> : null}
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

export function ReflectScreen() {
  return (
    <AreaStrings>
      <ReflectScreenBody />
    </AreaStrings>
  );
}
