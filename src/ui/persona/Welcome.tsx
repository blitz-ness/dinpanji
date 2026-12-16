/**
 * First set-up, after the pet has said hello on Today: pick one thing to work on, take one habit
 * that fits it, and go and do it. Everything else keeps its default, and the pet asks later.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { firstHabits } from '@/core/habits/packs';
import { DEFAULT_PERSONA, GOALS, MAX_GOALS, type Goal } from '@/core/persona/persona';
import { AreaStrings } from '@/i18n/AreaStrings';
import { requestPermission } from '@/reminders/notify';
import { createHabit } from '@/store/actions';
import { useAppStore, usePet, usePetSettings, useToday } from '@/store/hooks';
import { setPersona, usePersona } from '@/store/persona';

import { Button, Card, Screen } from '../components';
import { celebrate, tick } from '../motion';
import { Bubble } from '../pet/Bubble';
import { PetArt } from '../pet/PetArt';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { useClock } from './packUi';

const GOAL_EMOJI: Record<Goal, string> = {
  focus: '🎯',
  health: '💪',
  calm: '🧘',
  sleep: '😴',
  learn: '📚',
  money: '🧾',
  people: '🤝',
  quit: '📵',
};

function WelcomeBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const clock = useClock();
  const pet = usePet();
  const settings = usePetSettings();
  const saved = usePersona();
  const persona = saved ?? DEFAULT_PERSONA;
  const [goal, setGoal] = useState<Goal | null>(null);
  const [at, setAt] = useState(0);
  const ideas = useMemo(() => (goal ? firstHabits(goal, persona, t, today) : []), [goal, persona, t, today]);
  const idea = ideas[at % Math.max(1, ideas.length)];

  const start = () => {
    if (!goal || !idea) return;
    store.transaction(() => {
      setPersona(store, {
        ...persona,
        goals: [goal, ...persona.goals.filter((g) => g !== goal)].slice(0, MAX_GOALS),
        setOn: persona.setOn || today,
      });
      createHabit(store, idea);
    });
    celebrate();
    if (idea.reminders.length > 0) void requestPermission().catch(() => undefined);
    router.dismissTo('/');
  };

  return (
    <Screen back title={t('welcome.title')}>
      <View style={styles.hello}>
        {settings.hidden ? null : (
          <View importantForAccessibility="no-hide-descendants">
            <PetArt
              stage={pet.stage}
              mood={pet.mood}
              color={settings.color}
              traits={[]}
              size={104}
              cue={{ act: 'wave', n: goal ? 1 : 0 }}
            />
          </View>
        )}
        <View style={styles.grow}>
          <Bubble text={t(goal ? 'welcome.idea' : 'welcome.goal')} tail={settings.hidden ? 'none' : 'left'} />
        </View>
      </View>

      {goal === null || !idea ? (
        <>
          <View style={styles.goals}>
            {GOALS.map((g) => (
              <Pressable
                key={g}
                accessibilityRole="button"
                accessibilityLabel={t(`profile.goal.${g}`)}
                onPress={() => {
                  tick();
                  setAt(0);
                  setGoal(g);
                }}
                style={({ pressed }) => [
                  styles.goal,
                  { backgroundColor: colors.surface, borderColor: colors.border, transform: [{ translateY: pressed ? 2 : 0 }] },
                ]}
              >
                <Text style={styles.emoji}>{GOAL_EMOJI[g]}</Text>
                <Text style={[type.bodyStrong, styles.word, { color: colors.text }]}>{t(`profile.goal.${g}`)}</Text>
              </Pressable>
            ))}
          </View>
          <Button kind="quiet" label={t('welcome.own')} onPress={() => router.replace('/habit/new')} />
        </>
      ) : (
        <>
          <Card>
            <Text style={styles.big}>{idea.emoji}</Text>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[type.title, { color: colors.text }]}>
              {idea.name}
            </Text>
            <Text style={[type.body, { color: colors.textMuted }]}>{t('welcome.tiny', { tiny: idea.tiny })}</Text>
            {idea.reminders[0] ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>{t('welcome.reminder', { time: clock(idea.reminders[0]) })}</Text>
            ) : null}
          </Card>
          <Button kind="primary" label={t('welcome.start')} onPress={start} />
          {ideas.length > 1 ? <Button label={t('welcome.another')} onPress={() => setAt((i) => i + 1)} /> : null}
          <Button kind="quiet" label={t('welcome.goals')} onPress={() => setGoal(null)} />
        </>
      )}
    </Screen>
  );
}

export default function Welcome() {
  return (
    <AreaStrings>
      <WelcomeBody />
    </AreaStrings>
  );
}

const styles = StyleSheet.create({
  hello: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  goal: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 88,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    padding: space.sm,
  },
  emoji: { fontSize: 28 },
  word: { textAlign: 'center' },
  big: { fontSize: 44 },
});
