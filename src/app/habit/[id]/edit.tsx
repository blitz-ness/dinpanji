import { router, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AreaStrings } from '@/i18n/AreaStrings';
import { requestPermission } from '@/reminders/notify';
import { deleteHabit, setArchived, updateHabit } from '@/store/actions';
import { useAppStore, useHabit } from '@/store/hooks';
import { Button, Card, Screen } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import type { HabitFormValue } from '@/ui/HabitForm';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';

// The form is shared by the new and edit screens; loading it on demand keeps it out of every page's first load.
const HabitForm = lazy(() => import('@/ui/HabitForm').then((m) => ({ default: m.HabitForm })));

function EditHabitScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useAppStore();
  const habit = useHabit(id);

  if (!habit) {
    return (
      <Screen back title={t('detail.missing')}>
        <Text style={[type.body, { color: colors.textMuted }]}>{t('detail.missingBody')}</Text>
      </Screen>
    );
  }

  const save = (value: HabitFormValue) => {
    updateHabit(store, { ...habit, ...value });
    if (value.reminders.length > 0) void requestPermission().catch(() => undefined);
    router.back();
  };

  const remove = async () => {
    const yes = await confirm(t('edit.deleteTitle'), t('edit.deleteBody', { name: habit.name }), t('edit.delete'), t('common.cancel'));
    if (!yes) return;
    deleteHabit(store, habit.id);
    router.dismissTo('/');
  };

  return (
    <Screen back title={t('edit.title')}>
      <Suspense fallback={null}>
        <HabitForm initial={habit} onSave={save} saveLabel={t('edit.save')} />
      </Suspense>
      <Card muted>
        <Text style={[type.caption, { color: colors.textMuted }]}>{habit.archived ? t('edit.archivedNote') : t('edit.archiveNote')}</Text>
        <View style={styles.actions}>
          <Button
            label={habit.archived ? t('edit.unarchive') : t('edit.archive')}
            onPress={() => {
              setArchived(store, habit.id, !habit.archived);
              router.dismissTo('/');
            }}
          />
          <Button kind="danger" label={t('edit.delete')} onPress={() => void remove()} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

/** This screen's text loads with it on the web (see i18n/areas.web.ts). */
export default function EditHabitScreenWithStrings() {
  return (
    <AreaStrings>
      <EditHabitScreen />
    </AreaStrings>
  );
}
