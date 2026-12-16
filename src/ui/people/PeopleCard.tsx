import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { DayKey } from '@/core/dates';
import { goneQuiet } from '@/core/people/people';
import { logContact } from '@/store/actions';
import { useAppStore, useContacts, usePeople } from '@/store/hooks';

import { Button, Card } from '../components';
import { useFormat } from '../format';
import { celebrate } from '../motion';
import { useColors } from '../theme';
import { type } from '../tokens';

/** On Today only when someone has gone quiet for longer than you wanted: one name, one tap. */
export function PeopleCard({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const people = usePeople();
  const contacts = useContacts();
  const first = useMemo(() => goneQuiet(people, contacts, today)[0], [people, contacts, today]);
  if (!first) return null;
  return (
    <Card>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('people.card')}</Text>
      {first ? (
        <>
          <Text style={[type.body, { color: colors.text }]}>
            {first.ever
              ? t('people.quiet', { name: first.person.name, n: f.number(first.days) })
              : t('people.quietNever', { name: first.person.name })}
          </Text>
          <Button
            label={t('people.inTouch')}
            onPress={() => {
              logContact(store, first.person.id, today, 'talked');
              celebrate({ kind: 'done', emoji: '🤝', name: first.person.name });
            }}
          />
        </>
      ) : null}
      <Button kind="quiet" label={t('people.open')} onPress={() => router.push('/people')} />
    </Card>
  );
}
