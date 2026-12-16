import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildJournal, homeItems } from '@/core/pet';
import { useActiveDays, useHabits, useLogs, usePet, usePetSettings, useReviews, useToday } from '@/store/hooks';
import { Button, Card, ProgressBar, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { Pet } from '@/ui/pet/Pet';
import { useJournalText, usePetText } from '@/ui/pet/usePetText';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';
import { Emblem } from '@/ui/icons/Emblem';

import { Tile, TileGrid } from './Tile';

const JOURNAL_SHORT = 5;

/** Everything on the Pet tab, loaded on demand so the pet's drawing stays out of the web's first load. */
export function PetBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const pet = usePet();
  const settings = usePetSettings();
  const habits = useHabits();
  const reviews = useReviews();
  const logs = useLogs();
  const days = useActiveDays();
  const today = useToday();
  const text = usePetText(pet, settings.name);
  const journalText = useJournalText();
  const [pats, setPats] = useState(0);
  const [allJournal, setAllJournal] = useState(false);

  const traits = [pet.trait, pet.secondTrait].filter((x) => x !== null);
  const home = useMemo(() => homeItems(habits, logs, today), [habits, logs, today]);
  const journal = useMemo(() => buildJournal(habits, logs, days, today, reviews), [habits, logs, days, today, reviews]);
  const habitName = (id: string) => habits.find((h) => h.id === id)?.name ?? t('journal.oldHabit');

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text.description}
        accessibilityHint={t('pet.patHint')}
        onPress={() => {
          tick();
          setPats((n) => n + 1);
        }}
        style={[styles.stageCard, { backgroundColor: colors.sky2 }]}
      >
        <Pet stage={pet.stage} mood={pet.mood} color={settings.color} traits={traits} size={220} cue={{ act: 'giggle', n: pats }} />
        <Text accessibilityRole="header" style={[type.title, styles.center, { color: colors.text }]}>
          {text.displayName}
        </Text>
        <Text style={[type.label, { color: colors.textMuted }]}>{text.stage}</Text>
        <Text style={[type.body, styles.center, { color: colors.textMuted }]}>{text.mood}</Text>
        <View style={styles.growth}>
          <ProgressBar value={pet.progress} label={text.next} />
          <Text style={[type.caption, styles.center, { color: colors.text }]}>
            {t('pet.activeDays', { count: pet.activeDays, days: f.number(pet.activeDays) })}
          </Text>
          <Text style={[type.caption, styles.center, { color: colors.text }]}>{text.next}</Text>
        </View>
      </Pressable>

      <TileGrid>
        <Tile icon="profile" label={t('nav.profile')} tint="warm" onPress={() => router.push('/profile')} />
        <Tile icon="health" label={t('nav.health')} tint="warm" onPress={() => router.push('/health')} />
        <Tile icon="paw" label={t('pet.settings')} onPress={() => router.push('/prefs/pet')} />
      </TileGrid>

      <SectionTitle>{t('pet.home')}</SectionTitle>
      <Card>
        {home.length === 0 ? (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('pet.homeEmpty')}</Text>
        ) : (
          <View style={styles.room}>
            {home.map((item) => (
              <View
                key={item.habitId}
                accessible
                accessibilityRole="image"
                accessibilityLabel={t(item.doneToday ? 'pet.homeItemDone' : 'pet.homeItem', { name: item.name })}
                style={[styles.item, { borderColor: colors.border, backgroundColor: item.doneToday ? colors.surface : 'transparent' }]}
              >
                <View style={{ opacity: item.doneToday ? 1 : 0.35 }}>
                  <Emblem emoji={item.emoji} size={36} />
                </View>
              </View>
            ))}
          </View>
        )}
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('pet.homeHint')}</Text>
      </Card>

      <SectionTitle>{t('pet.journal')}</SectionTitle>
      <Card>
        {journal.length === 0 ? (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('pet.journalEmpty')}</Text>
        ) : (
          (allJournal ? journal : journal.slice(0, JOURNAL_SHORT)).map((entry, i) => (
            <View key={`${entry.kind}-${entry.day}-${i}`} style={styles.entry}>
              <Text style={[type.caption, { color: colors.textMuted }]}>{f.shortDate(entry.day)}</Text>
              <Text style={[type.body, { color: colors.text }]}>{journalText(entry, habitName, settings.name)}</Text>
            </View>
          ))
        )}
        {journal.length > JOURNAL_SHORT ? (
          <Button
            kind="quiet"
            label={allJournal ? t('pet.journalLess') : t('pet.journalAll', { n: f.number(journal.length) })}
            onPress={() => setAllJournal((v) => !v)}
          />
        ) : null}
      </Card>

      <SectionTitle>{t('pet.traits')}</SectionTitle>
      <Card>
        {traits.length === 0 ? (
          <Text style={[type.body, { color: colors.textMuted }]}>{t('pet.noTraits')}</Text>
        ) : (
          traits.map((trait, i) => (
            <Text key={trait} style={[type.body, { color: colors.text }]}>
              {t(i === 0 ? 'pet.traitFirst' : 'pet.traitSecond', { trait: t(`trait.${trait}`), look: t(`traitLook.${trait}`) })}
            </Text>
          ))
        )}
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('pet.howItGrows')}</Text>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  stageCard: { alignItems: 'center', borderRadius: radius.xxl, padding: space.lg, gap: space.xs, minHeight: 300 },
  center: { textAlign: 'center' },
  growth: { alignSelf: 'stretch', gap: space.xs, marginTop: space.sm },
  room: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entry: { gap: 2 },
});
