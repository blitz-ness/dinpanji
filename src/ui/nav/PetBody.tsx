import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildJournal, homeItems } from '@/core/pet';
import { useActiveDays, useHabits, useLogs, usePet, usePetSettings, useReviews, useToday } from '@/store/hooks';
import { Button, Card, ICON_INSET, IconSquare, List, MenuRow, ProgressBar, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { Pet } from '@/ui/pet/Pet';
import { useJournalText, usePetText } from '@/ui/pet/usePetText';
import { useColors } from '@/ui/theme';
import { radius, space, type } from '@/ui/tokens';
import { Emblem } from '@/ui/icons/Emblem';

import { Icon } from './Icon';

const JOURNAL_SHORT = 5;

const PLACES = [
  { icon: 'profile', tint: 'indigo', title: 'nav.profile', href: '/profile' },
  { icon: 'health', tint: 'pink', title: 'nav.health', href: '/health' },
  { icon: 'paw', tint: 'orange', title: 'pet.settings', href: '/prefs/pet' },
] as const;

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
        style={[styles.stageCard, { backgroundColor: colors.surface }]}
      >
        <Pet stage={pet.stage} mood={pet.mood} color={settings.color} traits={traits} size={220} cue={{ act: 'giggle', n: pats }} />
        <Text accessibilityRole="header" style={[type.title, styles.center, { color: colors.text }]}>
          {text.displayName}
        </Text>
        <Text style={[type.label, { color: colors.textMuted }]}>{text.stage}</Text>
        <View style={styles.growth}>
          <ProgressBar value={pet.progress} label={text.next} />
          <Text style={[type.label, styles.center, { color: colors.textMuted }]}>{text.next}</Text>
        </View>
      </Pressable>

      <List inset={ICON_INSET}>
        {PLACES.map((p) => (
          <MenuRow
            key={p.title}
            icon={
              <IconSquare tint={p.tint}>
                <Icon name={p.icon} color="#FFFFFF" size={21} />
              </IconSquare>
            }
            title={t(p.title)}
            onPress={() => router.push(p.href)}
          />
        ))}
      </List>

      <SectionTitle info={t('pet.homeHint')}>{t('pet.home')}</SectionTitle>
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
                style={[styles.item, { backgroundColor: item.doneToday ? colors.doneSoft : colors.surfaceMuted }]}
              >
                <View style={{ opacity: item.doneToday ? 1 : 0.35 }}>
                  <Emblem emoji={item.emoji} size={36} />
                </View>
              </View>
            ))}
          </View>
        )}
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

      <SectionTitle info={t('pet.howItGrows')}>{t('pet.traits')}</SectionTitle>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  entry: { gap: 2 },
});
