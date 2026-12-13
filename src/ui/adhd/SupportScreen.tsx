/**
 * Focus support settings: the switch, what it changes, and the reward menu.
 * Built around what helps many people with ADHD, and useful for anyone who
 * finds starting hard.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { addReward, MAX_REWARD_LENGTH, MAX_REWARDS, parseRewards } from '@/core/adhd/now';
import { setAdhdOn, setAdhdRewards } from '@/store/actions';
import { useAdhdOn, useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Button, Card, Field, Toggle } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const CHANGES = ['one', 'start', 'reward', 'time', 'quiet'] as const;

export function SupportScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const store = useAppStore();
  const on = useAdhdOn();
  const raw = useValue(VALUES.adhdRewards);
  const rewards = useMemo(() => parseRewards(raw), [raw]);
  const [draft, setDraft] = useState('');
  const full = rewards.length >= MAX_REWARDS;

  const add = () => {
    const next = addReward(rewards, draft);
    if (next.length === rewards.length) return;
    setAdhdRewards(store, next);
    setDraft('');
  };

  return (
    <>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('adhd.intro')}</Text>
        <Toggle label={t('adhd.switch')} hint={t('adhd.switchHint')} value={on} onChange={(v) => setAdhdOn(store, v)} />
        <View style={styles.list}>
          {CHANGES.map((c) => (
            <Text key={c} style={[type.body, { color: colors.text }]}>
              {`• ${t(`adhd.change.${c}`)}`}
            </Text>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={[type.heading, { color: colors.text }]}>{t('adhd.rewardsTitle')}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('adhd.rewardsHint')}</Text>
        {rewards.map((r) => (
          <View key={r} style={styles.reward}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>{r}</Text>
            <Button
              kind="quiet"
              label={t('adhd.remove')}
              accessibilityHint={t('adhd.removeHint', { reward: r })}
              onPress={() =>
                setAdhdRewards(
                  store,
                  rewards.filter((x) => x !== r),
                )
              }
            />
          </View>
        ))}
        {full ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {t('adhd.full', { count: MAX_REWARDS, n: f.number(MAX_REWARDS) })}
          </Text>
        ) : (
          <>
            <Field
              label={t('adhd.addLabel')}
              placeholder={t('adhd.addPlaceholder')}
              value={draft}
              maxLength={MAX_REWARD_LENGTH}
              onChangeText={setDraft}
              onSubmitEditing={add}
              returnKeyType="done"
            />
            <Button label={t('adhd.add')} disabled={!draft.trim()} onPress={add} />
          </>
        )}
      </Card>

      <Card muted>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('adhd.note')}</Text>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
  reward: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
});
