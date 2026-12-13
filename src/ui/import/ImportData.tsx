import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { ImportPlan, ImportProblem, ImportSource } from '@/core/import';
import type { ImportResult } from '@/store/importData';
import { useAppStore, useDeviceId, useToday } from '@/store/hooks';
import { Button } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

type Flow = typeof import('./flow');

type State =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'preview'; plan: ImportPlan; flow: Flow; preview: ReturnType<Flow['previewPlan']> }
  | { step: 'done'; result: ImportResult }
  | { step: 'problem'; problem: ImportProblem | 'unreadable' };

const SOURCE_KEYS: Record<ImportSource, string> = {
  dinpanji: 'import.fromDinpanji',
  loop: 'import.fromLoop',
  habitify: 'import.fromHabitify',
  json: 'import.fromJson',
  csv: 'import.fromCsv',
};

/**
 * Brings in history from another habit app or from a Dinpanji export. The
 * file is read first and summed up; nothing is saved until the person taps
 * Import. The readers load only when a file is chosen, so they add nothing to
 * the app's first load.
 */
export function ImportButtons() {
  const { t } = useTranslation();
  const colors = useColors();
  const format = useFormat();
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  const [state, setState] = useState<State>({ step: 'idle' });

  const choose = async () => {
    setState({ step: 'reading' });
    try {
      const flow = await import('./flow');
      const picked = await flow.pickFile();
      if (!picked) {
        setState({ step: 'idle' });
        return;
      }
      const files = flow.filesFromBytes(picked.name, picked.bytes);
      const read = files === 'tooBig' ? ({ ok: false, problem: 'tooBig' } as const) : flow.readImportFiles(files);
      setState(
        read.ok
          ? { step: 'preview', plan: read.plan, flow, preview: flow.previewPlan(read.plan, today) }
          : { step: 'problem', problem: read.problem },
      );
    } catch {
      setState({ step: 'problem', problem: 'unreadable' });
    }
  };

  const save = (flow: Flow, plan: ImportPlan) => {
    const result = flow.importPlan(store, plan, device, Date.now(), today);
    setState({ step: 'done', result });
  };

  const body = (text: string) => <Text style={[type.body, { color: colors.text }]}>{text}</Text>;

  if (state.step === 'preview') {
    const { preview } = state;
    return (
      <>
        {body(
          t('import.found', {
            source: t(SOURCE_KEYS[state.plan.source]),
            habits: t('import.habitCount', { n: format.number(preview.habits), count: preview.habits }),
            days: t('import.dayCount', { n: format.number(preview.days), count: preview.days }),
          }),
        )}
        {preview.first && preview.last
          ? body(t('import.span', { from: format.longDate(preview.first), to: format.longDate(preview.last) }))
          : null}
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('import.how')}</Text>
        <Button kind="primary" label={t('import.confirm')} onPress={() => save(state.flow, state.plan)} />
        <Button label={t('import.cancel')} onPress={() => setState({ step: 'idle' })} />
      </>
    );
  }

  return (
    <>
      {body(t('import.body'))}
      <Button
        label={state.step === 'reading' ? t('import.reading') : t('import.choose')}
        accessibilityHint={t('import.chooseHint')}
        disabled={state.step === 'reading'}
        onPress={() => void choose()}
      />
      {state.step === 'done' ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: colors.text }]}>
          {t('import.done', {
            habits: t('import.newHabitCount', { n: format.number(state.result.habitsAdded), count: state.result.habitsAdded }),
            days: t('import.dayCount', { n: format.number(state.result.daysAdded), count: state.result.daysAdded }),
          })}
          {state.result.daysSkipped > 0
            ? ` ${t('import.kept', { days: format.number(state.result.daysSkipped), count: state.result.daysSkipped })}`
            : ''}
        </Text>
      ) : null}
      {state.step === 'problem' ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: colors.danger }]}>
          {t(`import.problem.${state.problem}`)}
        </Text>
      ) : null}
    </>
  );
}
