import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MAX_PLAN_TEXT } from '@/core/plan/plan';
import { addPlanItem } from '@/store/actions';
import { useAppStore, usePlanOn } from '@/store/hooks';

import { Button, Field } from '../components';

/** Turns a kept line into something to do. The words are yours to write: a line is an idea, a task is a step. */
export function LineToTask({ text }: { text: string }) {
  const { t } = useTranslation();
  const store = useAppStore();
  const planOn = usePlanOn();
  const [draft, setDraft] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  if (!planOn) return null;
  if (added) return <Button kind="quiet" disabled label={t('reading.taskAdded')} onPress={() => undefined} />;
  if (draft === null) return <Button kind="quiet" label={t('reading.toTask')} onPress={() => setDraft('')} />;
  const add = () => {
    if (addPlanItem(store, draft, '', Date.now())) setAdded(true);
  };
  return (
    <>
      <Field
        label={t('reading.taskLabel')}
        placeholder={text.slice(0, 60)}
        value={draft}
        onChangeText={setDraft}
        maxLength={MAX_PLAN_TEXT}
        returnKeyType="done"
        onSubmitEditing={add}
      />
      <Button label={t('plan.captureButton')} disabled={!draft.trim()} onPress={add} />
    </>
  );
}
