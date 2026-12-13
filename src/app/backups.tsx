import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { useAppStore, useDeviceId } from '@/store/hooks';
import { localShelf } from '@/store/snapshotShelf';
import { listSnapshots, restoreSnapshot, UNDO_SLOT } from '@/sync';
import { Button, Card, Screen } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

function BackupsScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const device = useDeviceId();
  const [list, setList] = useState(() => listSnapshots(localShelf));
  const [message, setMessage] = useState<{ text: string; error: boolean } | undefined>(undefined);
  const body = [type.body, { color: colors.text }];
  const muted = [type.caption, { color: colors.textMuted }];

  const restore = useCallback(
    (slot: string, done: string) => {
      try {
        restoreSnapshot({ store, shelf: localShelf, slot, device });
        setMessage({ text: done, error: false });
      } catch {
        setMessage({ text: t('backups.failed'), error: true });
      }
      setList(listSnapshots(localShelf));
    },
    [store, device, t],
  );

  const time = (at: number) => f.time(new Date(at).getHours(), new Date(at).getMinutes());

  return (
    <Screen back title={t('backups.title')}>
      <Text style={body}>{t('backups.intro')}</Text>
      {message ? (
        <Text accessibilityLiveRegion="polite" style={[type.body, { color: message.error ? colors.danger : colors.text }]}>
          {message.text}
        </Text>
      ) : null}

      {list.undo ? (
        <Card>
          <Text style={body}>{t('backups.undoBody')}</Text>
          <Button
            kind="primary"
            label={t('backups.undo')}
            onPress={() =>
              void confirm(t('backups.undoTitle'), t('backups.undoConfirm'), t('backups.undo'), t('common.cancel')).then((yes) => {
                if (yes) restore(UNDO_SLOT, t('backups.undone'));
              })
            }
          />
        </Card>
      ) : null}

      {list.days.length === 0 ? (
        <Card>
          <Text style={body}>{t('backups.none')}</Text>
        </Card>
      ) : (
        list.days.map((item) => {
          const date = f.longDate(item.slot);
          return (
            <Card key={item.slot}>
              <Text style={[type.heading, { color: colors.text }]}>{date}</Text>
              <Text style={muted}>
                {t('backups.holds', {
                  habits: t('backups.habits', { count: item.rows.habits ?? 0, n: f.number(item.rows.habits ?? 0) }),
                  checkIns: t('backups.checkIns', { count: item.rows.checkIns ?? 0, n: f.number(item.rows.checkIns ?? 0) }),
                  time: time(item.takenAt),
                })}
              </Text>
              <Button
                label={t('backups.restore')}
                accessibilityHint={t('backups.restoreHint', { date })}
                onPress={() =>
                  void confirm(
                    t('backups.restoreTitle', { date }),
                    t('backups.restoreBody'),
                    t('backups.restore'),
                    t('common.cancel'),
                  ).then((yes) => {
                    if (yes) restore(item.slot, t('backups.restored', { date }));
                  })
                }
              />
            </Card>
          );
        })
      )}
    </Screen>
  );
}

/** This screen's text loads with it on the web (see i18n/areas.web.ts). */
export default function BackupsScreenWithStrings() {
  return (
    <AreaStrings>
      <BackupsScreen />
    </AreaStrings>
  );
}
