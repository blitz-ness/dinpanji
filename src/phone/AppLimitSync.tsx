import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { useAttentionOn } from '@/store/hooks';
import { useDuration } from '@/ui/format';
import { watchApps, workAppsSupported } from '@/work/workApps';

import { useAppLimits } from './appLimits';

/** Gives the phone today's limits in the person's language, again each time the app opens, in case it lost them. Renders nothing. */
function Sync() {
  const { t } = useTranslation();
  const duration = useDuration();
  const limits = useAppLimits();
  const on = useAttentionOn();
  const notices = on
    ? limits.map((l) => ({
        id: l.id,
        minutes: l.minutes,
        title: t('appLimits.noticeTitle', { app: l.label, time: duration(l.minutes) }),
        body: t('appLimits.noticeBody'),
      }))
    : [];
  const wanted = JSON.stringify(notices);
  const channel = t('appLimits.title');
  useEffect(() => {
    const send = () => void watchApps(JSON.parse(wanted), channel);
    send();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && send());
    return () => sub.remove();
  }, [wanted, channel]);
  return null;
}

export function AppLimitSync() {
  return workAppsSupported ? (
    <AreaStrings>
      <Sync />
    </AreaStrings>
  ) : null;
}
