import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { currentOrNext, lastDayOf, MAX_PAUSE_NOTE, PAUSE_REASONS, type PauseReason } from '@/core/pause/pause';
import { AreaStrings } from '@/i18n/AreaStrings';
import { removePause, startPause } from '@/store/actions';
import { useAppStore, usePauses, useToday } from '@/store/hooks';
import { Button, Card, Choice, Field, Screen, SectionTitle } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { PauseCard } from '@/ui/pause/PauseCard';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

type Start = 'yesterday' | 'today' | 'tomorrow';
const LENGTHS = [3, 7, 14, 0] as const;
type Length = (typeof LENGTHS)[number];

function StartSeason({ today }: { today: DayKey }) {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const [reason, setReason] = useState<PauseReason>('ill');
  const [start, setStart] = useState<Start>('today');
  const [length, setLength] = useState<Length>(7);
  const [note, setNote] = useState('');
  const [clash, setClash] = useState(false);
  const begin = () => {
    const from = start === 'yesterday' ? addDays(today, -1) : start === 'tomorrow' ? addDays(today, 1) : today;
    const to = length === 0 ? '' : addDays(from, length - 1);
    const id = startPause(store, from, to, reason, note);
    setClash(id === null);
    if (id) setNote('');
  };
  return (
    <Card>
      <Choice<PauseReason>
        label={t('pause.reason')}
        options={PAUSE_REASONS.map((r) => ({ value: r, label: t(`pause.reasons.${r}`) }))}
        value={reason}
        onChange={setReason}
      />
      <Choice<Start>
        label={t('pause.from')}
        options={(['yesterday', 'today', 'tomorrow'] as const).map((s) => ({ value: s, label: t(`pause.fromDay.${s}`) }))}
        value={start}
        onChange={setStart}
      />
      <Choice<Length>
        label={t('pause.length')}
        options={LENGTHS.map((n) => ({ value: n, label: t(`pause.lengths.${n}`) }))}
        value={length}
        onChange={setLength}
      />
      <Field label={t('pause.note')} value={note} onChangeText={setNote} maxLength={MAX_PAUSE_NOTE} />
      {clash ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
          {t('pause.overlap')}
        </Text>
      ) : null}
      <Button kind="primary" label={t('pause.start')} onPress={begin} />
    </Card>
  );
}

function PauseScreenBody() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const pauses = usePauses();
  const season = useMemo(() => currentOrNext(pauses, today), [pauses, today]);
  const past = useMemo(() => pauses.filter((p) => lastDayOf(p) < today).reverse(), [pauses, today]);
  const remove = async (id: string) => {
    if (await confirm(t('pause.removeTitle'), t('pause.removeBody'), t('pause.remove'), t('common.cancel'))) removePause(store, id);
  };
  return (
    <Screen back title={t('pause.title')}>
      <Text style={[type.body, { color: colors.textMuted }]}>{t('pause.intro')}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('pause.why')}</Text>

      {season ? <PauseCard pause={season} today={today} /> : null}
      {season && season.from <= today ? null : (
        <>
          <SectionTitle>{t('pause.startTitle')}</SectionTitle>
          <StartSeason today={today} />
        </>
      )}

      <SectionTitle>{t('pause.past')}</SectionTitle>
      <Card>
        {past.length === 0 ? <Text style={[type.body, { color: colors.textMuted }]}>{t('pause.noPast')}</Text> : null}
        {past.map((p) => (
          <View key={p.id} style={styles.row}>
            <Text style={[type.body, styles.grow, { color: colors.text }]}>
              {t('pause.pastRow', { reason: t(`pause.reasons.${p.reason}`), from: f.shortDate(p.from), to: f.shortDate(lastDayOf(p)) })}
            </Text>
            <Button kind="quiet" label={t('pause.remove')} onPress={() => void remove(p.id)} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1, flexShrink: 1 },
});

export default function PauseScreen() {
  return (
    <AreaStrings>
      <PauseScreenBody />
    </AreaStrings>
  );
}
