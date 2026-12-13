import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  byCloseness,
  CONTACT_KINDS,
  lastInTouch,
  MAX_PEOPLE,
  MAX_PERSON_NAME,
  MAX_PERSON_NOTE,
  peopleThisWeek,
  TOUCH_EVERY,
  type Person,
  type TouchEvery,
} from '@/core/people/people';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addPerson, logContact, removeContact, removePerson, updatePerson } from '@/store/actions';
import { useAppStore, useContacts, usePeople, useToday } from '@/store/hooks';
import { Button, Card, Choice, Field, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

function useEveryOptions() {
  const { t } = useTranslation();
  return TOUCH_EVERY.map((n) => ({ value: n, label: t(`people.everyOptions.${n}`) }));
}

function useCloseOptions() {
  const { t } = useTranslation();
  return [
    { value: 'yes' as const, label: t('people.yes') },
    { value: 'no' as const, label: t('people.no') },
  ];
}

function AddPerson({ count }: { count: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const everyOptions = useEveryOptions();
  const closeOptions = useCloseOptions();
  const [name, setName] = useState('');
  const [every, setEvery] = useState<TouchEvery>(14);
  const [close, setClose] = useState<'yes' | 'no'>('no');
  if (count >= MAX_PEOPLE) {
    return (
      <Card muted>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('people.full', { n: f.number(MAX_PEOPLE) })}</Text>
      </Card>
    );
  }
  const add = () => {
    if (addPerson(store, name, every, close === 'yes', today)) {
      setName('');
      setClose('no');
    }
  };
  return (
    <Card>
      <Field label={t('people.name')} value={name} onChangeText={setName} maxLength={MAX_PERSON_NAME} onSubmitEditing={add} />
      <Choice<TouchEvery> label={t('people.every')} options={everyOptions} value={every} onChange={setEvery} />
      <Choice<'yes' | 'no'> label={t('people.close')} options={closeOptions} value={close} onChange={setClose} />
      <Button label={t('people.add')} disabled={!name.trim()} onPress={add} />
    </Card>
  );
}

function PersonRow({ person, last }: { person: Person; last: string | undefined }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const everyOptions = useEveryOptions();
  const closeOptions = useCloseOptions();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person.name);
  const [note, setNote] = useState(person.note);
  const remove = async () => {
    const yes = await confirm(
      t('people.removeTitle', { name: person.name }),
      t('people.removeBody'),
      t('people.remove'),
      t('common.cancel'),
    );
    if (yes) removePerson(store, person.id);
  };
  return (
    <View style={styles.person}>
      <Text style={[type.heading, { color: colors.text }]}>
        {person.close ? `${person.name} · ${t('people.closeBadge')}` : person.name}
      </Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {[last ? t('people.last', { date: f.shortDate(last) }) : t('people.lastNever'), t(`people.everyOptions.${person.every}`)].join(
          ' · ',
        )}
      </Text>
      {person.note && !editing ? <Text style={[type.body, { color: colors.textMuted }]}>{person.note}</Text> : null}
      <View style={styles.row}>
        {CONTACT_KINDS.map((kind) => (
          <Button
            key={kind}
            kind="quiet"
            label={t(`people.kinds.${kind}`)}
            accessibilityHint={t('people.logHint', { kind: t(`people.kinds.${kind}`) })}
            onPress={() => logContact(store, person.id, today, kind)}
          />
        ))}
      </View>
      {editing ? (
        <>
          <Field label={t('people.name')} value={name} onChangeText={setName} maxLength={MAX_PERSON_NAME} />
          <Choice<TouchEvery>
            label={t('people.every')}
            options={everyOptions}
            value={person.every}
            onChange={(v) => updatePerson(store, person.id, { every: v })}
          />
          <Choice<'yes' | 'no'>
            label={t('people.close')}
            options={closeOptions}
            value={person.close ? 'yes' : 'no'}
            onChange={(v) => updatePerson(store, person.id, { close: v === 'yes' })}
          />
          <Field label={t('people.note')} value={note} onChangeText={setNote} maxLength={MAX_PERSON_NOTE} multiline />
          <View style={styles.row}>
            <Button
              label={t('people.save')}
              disabled={!name.trim()}
              onPress={() => {
                updatePerson(store, person.id, { name, note });
                setEditing(false);
              }}
            />
            <Button kind="quiet" label={t('people.remove')} onPress={() => void remove()} />
          </View>
        </>
      ) : (
        <Button kind="quiet" label={t('people.edit')} onPress={() => setEditing(true)} />
      )}
    </View>
  );
}

function PeopleScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const people = usePeople();
  const contacts = useContacts();
  const sorted = useMemo(() => byCloseness(people), [people]);
  const last = useMemo(() => lastInTouch(contacts, today), [contacts, today]);
  const names = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);
  const night = sorted.filter((p) => p.close);
  const week = peopleThisWeek(contacts, today);
  const recent = useMemo(() => [...contacts].reverse().slice(0, 15), [contacts]);
  return (
    <Screen back title={t('people.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('people.intro')}</Text>

      <Card>
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('people.nightTitle')}</Text>
        <Text style={[type.body, { color: colors.text }]}>
          {night.length > 0 ? t('people.nightSome', { names: night.map((p) => p.name).join(', ') }) : t('people.nightNone')}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {week === 0 ? t('people.weekNone') : t('people.week', { count: week, n: f.number(week) })}
        </Text>
      </Card>

      <SectionTitle>{t('people.list')}</SectionTitle>
      <Card>
        {sorted.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('people.none')}</Text> : null}
        {sorted.map((p) => (
          <PersonRow key={p.id} person={p} last={last.get(p.id)} />
        ))}
      </Card>

      <SectionTitle>{t('people.addTitle')}</SectionTitle>
      <AddPerson count={people.length} />

      {recent.length > 0 ? (
        <>
          <SectionTitle>{t('people.recent')}</SectionTitle>
          <Card>
            {recent.map((c) => (
              <View key={c.id} style={styles.row}>
                <Text style={[type.body, styles.grow, { color: colors.text }]}>
                  {t('people.recentRow', {
                    kind: t(`people.kinds.${c.kind}`),
                    name: names.get(c.personId) ?? '',
                    date: f.shortDate(c.day),
                  })}
                </Text>
                <Button kind="quiet" label={t('people.undo')} onPress={() => removeContact(store, c.id)} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1, flexShrink: 1 },
  person: { gap: space.xs },
});

export default function PeopleScreen() {
  return (
    <AreaStrings>
      <PeopleScreenBody />
    </AreaStrings>
  );
}
