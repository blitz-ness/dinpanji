import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { MAX_MONEY_TEXT, type MonthKey } from '@/core/money/money';
import { setMoneyMonth } from '@/store/actions';
import { useAppStore, useMoneyMonths } from '@/store/hooks';

import { Button, Field } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';
import { useOneLine } from '../OneLineNote';

/** "November 2026", in the person's language. */
export function useMonthName(): (month: MonthKey) => string {
  const f = useFormat();
  return (month) => {
    try {
      const date = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 15, 12);
      return new Intl.DateTimeFormat(f.locale, { month: 'long', year: 'numeric' }).format(date);
    } catch {
      return month;
    }
  };
}

/** The three questions for a month: what was worth it, what wasn't, and one change. */
export function MonthLook({ month, onSaved }: { month: MonthKey; onSaved?: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const enough = useOneLine('enough');
  const auto = useOneLine('auto');
  const store = useAppStore();
  const saved = useMoneyMonths().find((m) => m.month === month);
  const [well, setWell] = useState(saved?.well ?? '');
  const [regret, setRegret] = useState(saved?.regret ?? '');
  const [change, setChange] = useState(saved?.change ?? '');
  const dirty = well !== (saved?.well ?? '') || regret !== (saved?.regret ?? '') || change !== (saved?.change ?? '');

  const save = () => {
    setMoneyMonth(store, month, well, regret, change);
    onSaved?.();
  };

  return (
    <>
      {enough ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('enough.line', { text: enough })}</Text> : null}
      {auto ? <Text style={[type.caption, { color: colors.textMuted }]}>{t('auto.line', { text: auto })}</Text> : null}
      <Field label={t('money.well')} value={well} onChangeText={setWell} maxLength={MAX_MONEY_TEXT} multiline />
      <Field label={t('money.regret')} value={regret} onChangeText={setRegret} maxLength={MAX_MONEY_TEXT} multiline />
      <Field label={t('money.change')} value={change} onChangeText={setChange} maxLength={MAX_MONEY_TEXT} multiline />
      <Button kind="primary" label={saved ? t('money.update') : t('money.save')} disabled={!dirty} onPress={save} />
    </>
  );
}
