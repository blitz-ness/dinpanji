import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import type { ImportPlan, ImportProblem } from '@/core/import';
import type { ImportResult, ImportTargets } from '@/store/importData';
import { useAppStore, useDeviceId, useToday } from '@/store/hooks';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

type Flow = typeof import('./flow');

type State =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'preview'; plan: ImportPlan; flow: Flow }
  | { step: 'done'; result: ImportResult; flow: Flow }
  | { step: 'problem'; problem: ImportProblem | 'unreadable' };

/**
 * Brings in history from another habit app or from a Dinpanji export. The
 * file is read first and listed, so the person can pick what to bring in and
 * where it goes; nothing is saved until they tap Import. The readers load only when a file is chosen, so they add nothing to
 * the app's first load.
 */
export function ImportButtons() {
  const { t } = useTranslation();
  const colors = useColors();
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
      setState(read.ok ? { step: 'preview', plan: read.plan, flow } : { step: 'problem', problem: read.problem });
    } catch {
      setState({ step: 'problem', problem: 'unreadable' });
    }
  };

  const save = (flow: Flow, plan: ImportPlan, targets: ImportTargets) => {
    const result = flow.importPlan(store, plan, device, Date.now(), today, targets);
    setState({ step: 'done', result, flow });
  };

  if (state.step === 'preview') {
    const { plan, flow } = state;
    return (
      <flow.ImportPreview
        plan={plan}
        today={today}
        onImport={(picked, targets) => save(flow, picked, targets)}
        onCancel={() => setState({ step: 'idle' })}
      />
    );
  }

  return (
    <>
      <Button
        label={state.step === 'reading' ? t('import.reading') : t('import.choose')}
        accessibilityHint={t('import.chooseHint')}
        disabled={state.step === 'reading'}
        onPress={() => void choose()}
      />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('import.supports')}</Text>
      {state.step === 'done' ? <state.flow.ImportDone result={state.result} onClose={() => setState({ step: 'idle' })} /> : null}
      {state.step === 'problem' ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: colors.danger }]}>
          {t(`import.problem.${state.problem}`)}
        </Text>
      ) : null}
    </>
  );
}
