import { useTranslation } from 'react-i18next';
import { Platform, Text } from 'react-native';

import { useSync } from '@/store/SyncProvider';
import { Button, Card } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { ConnectDrive } from './ConnectDrive';
import { EncryptionSettings } from './EncryptionSettings';

function lastSyncTime(at: number, time: (hour: number, minute: number) => string): string {
  const date = new Date(at);
  return time(date.getHours(), date.getMinutes());
}

/** The Sync card on the settings screen. */
export function SyncSettings() {
  const { t } = useTranslation();
  const colors = useColors();
  const f = useFormat();
  const { view, disconnect, syncNow } = useSync();
  const body = [type.body, { color: colors.text }];
  const muted = [type.caption, { color: colors.textMuted }];

  if (view.kind === 'unavailable') {
    return (
      <Card>
        <Text style={body}>{t('sync.unavailable')}</Text>
      </Card>
    );
  }

  if (view.kind === 'off') {
    return (
      <Card>
        <Text style={body}>{t('sync.offBody')}</Text>
        <ConnectDrive />
        {Platform.OS === 'web' ? <Text style={muted}>{t('sync.webHint')}</Text> : null}
      </Card>
    );
  }

  const who = view.email ? t('sync.connectedAs', { email: view.email }) : t('sync.connected');

  if (view.kind === 'signInAgain') {
    return (
      <Card>
        <Text style={body}>{who}</Text>
        <Text style={[type.body, { color: colors.danger }]}>{t('sync.signInNeeded')}</Text>
        <ConnectDrive again />
        <Button kind="quiet" label={t('sync.disconnect')} onPress={() => void disconnect()} />
      </Card>
    );
  }

  const status = view.status;
  const line =
    status?.state === 'syncing'
      ? t('sync.syncing')
      : status?.state === 'error'
        ? t('sync.retrying')
        : view.lastSync
          ? t('sync.lastSync', { time: lastSyncTime(view.lastSync, f.time) })
          : t('sync.waiting');

  return (
    <>
      <Card>
        <Text style={body}>{who}</Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[
            type.body,
            {
              color: status?.state === 'error' ? colors.danger : colors.textMuted,
            },
          ]}
        >
          {line}
        </Text>
        {view.devices && view.devices > 1 ? (
          <Text style={muted}>
            {t('sync.devices', {
              count: view.devices,
              n: f.number(view.devices),
            })}
          </Text>
        ) : null}
        <Button label={t('sync.syncNow')} onPress={syncNow} disabled={status?.state === 'syncing'} />
        <Button
          kind="danger"
          label={t('sync.disconnect')}
          onPress={() =>
            void confirm(t('sync.disconnectTitle'), t('sync.disconnectBody'), t('sync.disconnect'), t('common.cancel')).then((yes) => {
              if (yes) void disconnect();
            })
          }
        />
      </Card>
      <EncryptionSettings
        encrypted={view.encrypted}
        locked={view.locked}
        ownLocked={view.ownLocked}
        plain={view.plain}
        recovery={view.recovery}
      />
    </>
  );
}
