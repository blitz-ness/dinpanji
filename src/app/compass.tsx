import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  aimFor,
  areaWeeks,
  daysLeft,
  MAX_AIM_LENGTH,
  MAX_AREA_NAME,
  MAX_AREAS,
  periodKey,
  type AimKind,
  type AreaWeek,
  type LifeArea,
} from '@/core/compass/compass';
import { AreaStrings } from '@/i18n/AreaStrings';
import { addArea, linkHabitArea, removeArea, setAim, setAimDone, updateArea } from '@/store/actions';
import { useAims, useAppStore, useAreas, useHabitAreas, useHabits, useLogs, useToday } from '@/store/hooks';
import { Button, Card, Chips, Field, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { celebrate } from '@/ui/motion';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { EmblemText } from '@/ui/icons/Emblem';

/** Starting points when no area exists yet; tapping one adds it. */
// Loaded on demand with the other book notes; see ui/books.
const AimLines = lazy(() => import('@/ui/reading/area').then((m) => ({ default: m.AimLines })));
const Purpose = lazy(() => import('@/ui/books').then((m) => ({ default: m.Purpose })));

const STARTERS = [
  { key: 'health', emoji: '💪' },
  { key: 'work', emoji: '💼' },
  { key: 'family', emoji: '🏡' },
  { key: 'friends', emoji: '🤝' },
  { key: 'learning', emoji: '📚' },
  { key: 'money', emoji: '💰' },
  { key: 'inner', emoji: '🕊️' },
] as const;

function AimCard({ kind, areas }: { kind: AimKind; areas: LifeArea[] }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const aims = useAims();
  const period = periodKey(kind, today);
  const aim = aimFor(aims, period);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [areaId, setAreaId] = useState('');
  const left = daysLeft(period, today);
  const area = aim ? areas.find((a) => a.id === aim.areaId) : undefined;

  const start = () => {
    setDraft(aim?.text ?? '');
    setAreaId(aim?.areaId ?? '');
    setEditing(true);
  };
  const save = () => {
    setAim(store, period, draft, areaId);
    setEditing(false);
  };

  if (!aim || editing) {
    return (
      <Card>
        <Field
          label={t(`compass.${kind}Label`, { period: kind === 'year' ? f.digits(Number(period)) : f.number(Number(period.slice(-1))) })}
          hint={t(`compass.${kind}Prompt`)}
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_AIM_LENGTH}
          returnKeyType="done"
          onSubmitEditing={() => (draft.trim() ? save() : undefined)}
        />
        {areas.length > 0 ? (
          <Chips
            label={t('compass.serves')}
            radio
            options={areas.map((a) => ({ value: a.id, emoji: a.emoji, label: a.name }))}
            selected={areaId ? [areaId] : []}
            onToggle={(id) => setAreaId((cur) => (cur === id ? '' : id))}
          />
        ) : null}
        {draft.trim() || editing ? (
          <View style={styles.buttons}>
            <Button kind="primary" label={t('compass.save')} disabled={!draft.trim()} onPress={save} style={styles.grow} />
            {editing ? <Button kind="quiet" label={t('common.cancel')} onPress={() => setEditing(false)} /> : null}
            {editing && aim ? (
              <Button
                kind="quiet"
                label={t('common.remove')}
                onPress={() => {
                  setAim(store, period, '', '');
                  setEditing(false);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </Card>
    );
  }

  const done = aim.doneAt > 0;
  return (
    <Card muted={done}>
      <Text style={[type.caption, { color: colors.textMuted }]}>
        {t(`compass.${kind}Label`, { period: kind === 'year' ? f.digits(Number(period)) : f.number(Number(period.slice(-1))) })}
        {area ? ` · ${area.emoji} ${area.name}` : ''}
      </Text>
      <Text style={[type.heading, { color: colors.text }, done ? styles.doneText : null]}>{aim.text}</Text>
      <Text style={[type.caption, { color: done ? colors.accent : colors.textMuted }]}>
        {done ? t('compass.reached') : t('compass.daysLeft', { count: left, n: f.number(left) })}
      </Text>
      <Suspense fallback={null}>
        <AimLines period={period} />
      </Suspense>
      <View style={styles.buttons}>
        {done ? (
          <Button kind="quiet" label={t('compass.reopen')} onPress={() => setAimDone(store, period, 0)} />
        ) : (
          <Button
            label={t('compass.markReached')}
            onPress={() => {
              setAimDone(store, period, Date.now());
              celebrate({ kind: 'done', emoji: '🏆', name: aim.text });
            }}
          />
        )}
        <Button kind="quiet" label={t('compass.change')} onPress={start} />
      </View>
    </Card>
  );
}

function AreaCard({ week, links }: { week: AreaWeek; links: Map<string, string> }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const habits = useHabits();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(week.area.name);
  const [emoji, setEmoji] = useState(week.area.emoji);
  const [linking, setLinking] = useState(false);
  const active = habits.filter((h) => !h.archived);
  const { area } = week;

  const remove = async () => {
    const yes = await confirm(
      t('compass.removeTitle', { name: area.name }),
      t('compass.removeBody'),
      t('common.remove'),
      t('common.cancel'),
    );
    if (yes) removeArea(store, area.id);
  };

  if (editing) {
    return (
      <Card>
        <View style={styles.row}>
          <View style={styles.emojiField}>
            <Field label={t('compass.emoji')} value={emoji} onChangeText={setEmoji} />
          </View>
          <View style={styles.grow}>
            <Field label={t('compass.areaName')} value={name} onChangeText={setName} maxLength={MAX_AREA_NAME} />
          </View>
        </View>
        <View style={styles.buttons}>
          <Button
            kind="primary"
            label={t('compass.save')}
            disabled={!name.trim()}
            onPress={() => {
              updateArea(store, area.id, name, emoji);
              setEditing(false);
            }}
            style={styles.grow}
          />
          <Button kind="quiet" label={t('common.cancel')} onPress={() => setEditing(false)} />
          <Button kind="danger" label={t('common.remove')} onPress={remove} />
        </View>
      </Card>
    );
  }

  const summary =
    week.habits.length === 0
      ? t('compass.noHabits')
      : week.done === 0
        ? t('compass.quietWeek')
        : t('compass.week', { count: week.done, n: f.number(week.done), days: f.number(week.activeDays) });

  return (
    <Card>
      <EmblemText emoji={area.emoji} style={[type.heading, { color: colors.text }]}>
        {area.name}
      </EmblemText>
      <Text style={[type.body, { color: week.habits.length > 0 && week.done === 0 ? colors.textMuted : colors.text }]}>{summary}</Text>
      {week.habits.length > 0 && !linking ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{week.habits.map((h) => h.name).join(' · ')}</Text>
      ) : null}
      {linking ? (
        active.length > 0 ? (
          <Chips
            label={t('compass.linkLabel')}
            options={active.map((h) => {
              const other = links.get(h.id);
              return { value: h.id, label: other && other !== area.id ? `${h.name} ↺` : h.name };
            })}
            selected={active.filter((h) => links.get(h.id) === area.id).map((h) => h.id)}
            onToggle={(id) => linkHabitArea(store, id, links.get(id) === area.id ? '' : area.id)}
          />
        ) : (
          <Text style={[type.caption, { color: colors.textMuted }]}>{t('compass.noHabitsYet')}</Text>
        )
      ) : null}
      {linking && active.some((h) => links.has(h.id) && links.get(h.id) !== area.id) ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('compass.moveHint')}</Text>
      ) : null}
      <View style={styles.buttons}>
        <Button kind="quiet" label={linking ? t('compass.linkDone') : t('compass.link')} onPress={() => setLinking((v) => !v)} />
        <Button
          kind="quiet"
          label={t('compass.edit')}
          onPress={() => {
            setName(area.name);
            setEmoji(area.emoji);
            setEditing(true);
          }}
        />
      </View>
    </Card>
  );
}

function AddArea({ count }: { count: number }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const areas = useAreas();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const taken = new Set(areas.map((a) => a.name.toLowerCase()));
  const starters = STARTERS.map((s) => ({ ...s, name: t(`compass.starter.${s.key}`) })).filter((s) => !taken.has(s.name.toLowerCase()));

  if (count >= MAX_AREAS) {
    return <Text style={[type.caption, { color: colors.textMuted }]}>{t('compass.full', { n: MAX_AREAS })}</Text>;
  }
  const add = () => {
    if (addArea(store, name, emoji)) {
      setName('');
      setEmoji('');
    }
  };
  return (
    <Card>
      {starters.length > 0 ? (
        <Chips
          label={t('compass.starters')}
          options={starters.map((s) => ({ value: s.key, emoji: s.emoji, label: s.name }))}
          selected={[]}
          onToggle={(key) => {
            const s = starters.find((x) => x.key === key);
            if (s) addArea(store, s.name, s.emoji);
          }}
        />
      ) : null}
      <View style={styles.row}>
        <View style={styles.emojiField}>
          <Field label={t('compass.emoji')} value={emoji} onChangeText={setEmoji} placeholder="🧭" />
        </View>
        <View style={styles.grow}>
          <Field
            label={t('compass.areaName')}
            value={name}
            onChangeText={setName}
            maxLength={MAX_AREA_NAME}
            returnKeyType="done"
            onSubmitEditing={add}
          />
        </View>
      </View>
      <Button label={t('compass.add')} disabled={!name.trim()} onPress={add} />
    </Card>
  );
}

function CompassScreenBody() {
  const { t } = useTranslation();
  const colors = useColors();
  const today = useToday();
  const areas = useAreas();
  const habits = useHabits();
  const logs = useLogs();
  const links = useHabitAreas();
  const weeks = useMemo(() => areaWeeks(areas, habits, links, logs, today), [areas, habits, links, logs, today]);
  const unlinked = habits.filter((h) => !h.archived && !areas.some((a) => a.id === links.get(h.id))).length;

  return (
    <Screen back title={t('compass.title')} scene="compass" say={t('scene.compass')} info={t('compass.intro')}>
      <SectionTitle>{t('compass.aims')}</SectionTitle>
      <AimCard kind="year" areas={areas} />
      <AimCard kind="quarter" areas={areas} />

      <Suspense fallback={null}>
        <Purpose />
      </Suspense>

      <SectionTitle>{t('compass.areas')}</SectionTitle>
      {weeks.map((w) => (
        <AreaCard key={w.area.id} week={w} links={links} />
      ))}
      {areas.length > 0 && unlinked > 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('compass.unlinked', { count: unlinked })}</Text>
      ) : null}
      <AddArea count={areas.length} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  grow: { flexGrow: 1, flexShrink: 1 },
  emojiField: { width: 72 },
  doneText: { textDecorationLine: 'line-through' },
});

export default function CompassScreen() {
  return (
    <AreaStrings>
      <CompassScreenBody />
    </AreaStrings>
  );
}
