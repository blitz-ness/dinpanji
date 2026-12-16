import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildJournal } from '@/core/pet/journal';
import { homeItems } from '@/core/pet/pet';
import { useActiveDays, useHabits, useLogs, usePet, usePetSettings, useReviews, useToday } from '@/store/hooks';
import { Avatar } from '@/ui/avatar/Avatar';
import { Button, Card, ICON_INSET, IconSquare, List, MenuRow, ProgressBar, SectionTitle } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { tick } from '@/ui/motion';
import { Pet } from '@/ui/pet/Pet';
import { usePetCondition } from '@/ui/pet/usePetCondition';
import { useJournalText, usePetText } from '@/ui/pet/usePetText';
import { useColors } from '@/ui/theme';
import { radius, space, type, world } from '@/ui/tokens';
import { Ellipse, Path, Svg } from '@/ui/pet/svg';
import { Sheet } from '@/ui/world/Sheet';
import { SkyBack } from '@/ui/world/SkyBack';
import { Emblem } from '@/ui/icons/Emblem';

import { Icon } from './Icon';

const JOURNAL_SHORT = 5;
/** More habits than this would push the pet off the first screen. */
const SHELF = 10;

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
  const journalText = useJournalText();
  const [allJournal, setAllJournal] = useState(false);

  const traits = [pet.trait, pet.secondTrait].filter((x) => x !== null);
  const journal = useMemo(() => buildJournal(habits, logs, days, today, reviews), [habits, logs, days, today, reviews]);
  const habitName = (id: string) => habits.find((h) => h.id === id)?.name ?? t('journal.oldHabit');

  return (
    <>
      <List inset={ICON_INSET}>
        {PLACES.map((p) => (
          <MenuRow
            key={p.title}
            icon={
              p.icon === 'profile' ? (
                <Avatar size={32} />
              ) : (
                <IconSquare tint={p.tint}>
                  <Icon name={p.icon} color="#FFFFFF" size={21} />
                </IconSquare>
              )
            }
            title={t(p.title)}
            onPress={() => router.push(p.href)}
          />
        ))}
      </List>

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

/** The pet at home: large on its own ground, with each habit's thing around it, lit once it is done today. */
export function PetHome() {
  const { t } = useTranslation();
  const colors = useColors();
  const pet = usePet();
  const condition = usePetCondition();
  const settings = usePetSettings();
  const habits = useHabits();
  const logs = useLogs();
  const today = useToday();
  const text = usePetText(pet, settings.name);
  const home = useMemo(() => homeItems(habits, logs, today).slice(0, SHELF), [habits, logs, today]);
  const [pats, setPats] = useState(0);
  return (
    <View style={styles.home}>
      <SkyBack sky="dusk" orb={false} />
      <View style={styles.shelf}>
        {home.map((item) => (
          <View
            key={item.habitId}
            accessible
            accessibilityRole="image"
            accessibilityLabel={t(item.doneToday ? 'pet.homeItemDone' : 'pet.homeItem', { name: item.name })}
            style={[styles.item, item.doneToday && styles.lit]}
          >
            <View style={{ opacity: item.doneToday ? 1 : 0.45 }}>
              <Emblem emoji={item.emoji} size={30} />
            </View>
          </View>
        ))}
      </View>
      <View style={styles.ground} pointerEvents="none">
        <Svg width="100%" height={150} preserveAspectRatio="none" viewBox="0 0 100 150">
          <Path d="M0 44Q50 -16 100 44V150H0Z" fill={world.ground} />
          <Ellipse cx={16} cy={62} rx={9} ry={9} fill={world.patch} />
          <Ellipse cx={84} cy={74} rx={11} ry={10} fill={world.patch} />
        </Svg>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text.description}
        accessibilityHint={t('pet.patHint')}
        onPress={() => {
          tick();
          setPats((n) => n + 1);
        }}
      >
        <Pet
          stage={pet.stage}
          mood={pet.mood}
          color={settings.color}
          traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
          size={220}
          cue={{ act: 'giggle', n: pats }}
        />
      </Pressable>
      <View style={[styles.plate, { backgroundColor: colors.surface }]}>
        <Text accessibilityRole="header" style={[type.title, styles.center, { color: colors.text }]}>
          {text.displayName}
        </Text>
        <View style={styles.growth}>
          <ProgressBar value={pet.progress} label={text.next} />
        </View>
        <Text style={[type.label, styles.center, { color: colors.text }]}>{text.next}</Text>
        {condition === 'steady' ? null : (
          <Text style={[type.caption, styles.center, { color: colors.textMuted }]}>{t(`pet.with.${condition}`)}</Text>
        )}
      </View>
      <Sheet />
    </View>
  );
}

const styles = StyleSheet.create({
  home: { alignItems: 'center', paddingBottom: 40, gap: space.sm },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.lg },
  item: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  lit: { backgroundColor: '#FFFFFF' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  plate: {
    width: '88%',
    maxWidth: 420,
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
  },
  center: { textAlign: 'center' },
  growth: { alignSelf: 'stretch' },
  entry: { gap: 2 },
});
