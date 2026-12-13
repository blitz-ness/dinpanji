/**
 * The experimental on-phone AI switch in the profile, off by default. It only
 * shows where the phone has a model (recent Android phones with Gemini Nano),
 * and turning it on may first ask the system to download the model.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { aiStatus, downloadAi, type AiStatus } from '@/ai/onDeviceAi';
import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Choice } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export function AiSwitch() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const on = useValue(VALUES.aiOn) === true;
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [note, setNote] = useState<'downloading' | 'failed' | null>(null);

  useEffect(() => {
    let live = true;
    void aiStatus().then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, []);

  if (status === null || status === 'unavailable') return null;

  const turnOn = async () => {
    store.setValue(VALUES.aiOn, true);
    if (status === 'available') return;
    setNote('downloading');
    const ok = await downloadAi();
    setNote(ok ? null : 'failed');
    setStatus(await aiStatus());
  };

  return (
    <>
      <Choice<'on' | 'off'>
        label={t('profile.ai')}
        options={[
          { value: 'on', label: t('profile.on') },
          { value: 'off', label: t('profile.off') },
        ]}
        value={on ? 'on' : 'off'}
        onChange={(v) => (v === 'on' ? void turnOn() : store.delValue(VALUES.aiOn))}
      />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('profile.aiHint')}</Text>
      {note ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
          {t(`profile.ai_${note}`)}
        </Text>
      ) : null}
    </>
  );
}
