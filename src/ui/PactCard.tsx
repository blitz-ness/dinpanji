import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import type { HabitLog } from '@/core/habits/log';
import { MAX_PACT_NAME, MAX_PACT_STAKE, newPact, PACT_LENGTHS, pactProgress, type Pact } from '@/core/habits/pact';
import type { Habit } from '@/core/habits/types';
import { setPact } from '@/store/actions';
import { useAppStore } from '@/store/hooks';

import { Button, Card, Choice, Field } from './components';
import { useFormat } from './format';
import { shareText } from './share';
import { useColors } from './theme';
import { Fold } from './today/Fold';
import { type } from './tokens';

/** A promise about this habit, sent to a friend as a message. The friend needs no app, and nothing is sent by itself. */
export function PactCard({ habit, log, today }: { habit: Habit; log: HabitLog; today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const [friend, setFriend] = useState('');
  const [stake, setStake] = useState('');
  const [days, setDays] = useState<number>(14);
  const [copied, setCopied] = useState(false);
  const { pact } = habit;
  const body = [type.body, { color: colors.text }];

  const send = (lines: string[]) => void shareText(lines.filter(Boolean).join('\n')).then(setCopied);
  const promise = (p: Pact) =>
    send([
      t('pact.message', { habit: habit.name, until: f.longDate(p.until) }),
      p.stake ? t('pact.messageStake', { stake: p.stake }) : '',
      t('pact.messageAsk'),
    ]);
  const note = copied ? (
    <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
      {t('pact.copied')}
    </Text>
  ) : null;

  if (!pact) {
    return (
      <Card>
        <Fold label={t('pact.title')}>
          <Field label={t('pact.friend')} value={friend} onChangeText={setFriend} maxLength={MAX_PACT_NAME} hint={t('pact.hint')} />
          <Choice
            label={t('pact.length')}
            options={PACT_LENGTHS.map((n) => ({ value: n as number, label: t('pact.days', { count: n, n: f.number(n) }) }))}
            value={days}
            onChange={setDays}
          />
          <Field
            label={t('pact.stake')}
            placeholder={t('pact.stakePlaceholder')}
            value={stake}
            onChangeText={setStake}
            maxLength={MAX_PACT_STAKE}
          />
          <Button
            label={t('pact.send')}
            disabled={!friend.trim()}
            onPress={() => {
              const made = newPact(friend, stake, days, today);
              setPact(store, habit.id, made);
              promise(made);
            }}
          />
        </Fold>
      </Card>
    );
  }

  const { kept, left, over } = pactProgress(pact, habit, log, today);
  const keptText = t('pact.kept', { count: kept, n: f.number(kept) });
  return (
    <Card>
      <Text style={[type.bodyStrong, { color: colors.text }]}>{t('pact.with', { friend: pact.friend })}</Text>
      <Text style={body}>{over ? keptText : `${keptText} ${t('pact.left', { count: left, n: f.number(left) })}`}</Text>
      {pact.stake ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('pact.messageStake', { stake: pact.stake })}</Text> : null}
      <Button
        label={t('pact.tell')}
        onPress={() =>
          send([
            t(over ? 'pact.messageOver' : 'pact.messageSoFar', { habit: habit.name, until: f.longDate(pact.until) }),
            t('pact.messageKept', { count: kept, n: f.number(kept) }),
          ])
        }
      />
      {note}
      <Button kind="quiet" label={t(over ? 'pact.finish' : 'pact.end')} onPress={() => setPact(store, habit.id, null)} />
    </Card>
  );
}
