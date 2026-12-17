import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { cleanVo2 } from '@/core/body/body';
import { EXPORT_MIME, exportCsv, exportFileName, exportJson, type ExportData, type ExportKind } from '@/core/export/export';
import {
  TABLES,
  VALUES,
  tableToCheckIns,
  tableToDailies,
  tableToAims,
  tableToAreas,
  tableToDayLogs,
  tableToHabitAreas,
  tableToHabits,
  tableToAttention,
  tableToDistractions,
  tableToMoves,
  tableToReflections,
  tableToUndone,
  tableToMoneyMonths,
  tableToBooks,
  tableToHighlights,
  tableToReadDays,
  tableToPauses,
  tableToPeople,
  tableToContacts,
  tableToNotes,
  tableToResets,
  tableToPlanItems,
  tableToRestDays,
  tableToRests,
  tableToReviews,
  tableToSessions,
  tableToUrges,
} from '@/store/rows';
import { useAppStore, useHabitLimit, usePetSettings, useToday } from '@/store/hooks';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

import { saveTextFile } from './saveFile';

/** A byte-order mark, so spreadsheets read Bangla text in a CSV file as UTF-8. */
const BOM = '﻿';

/** Buttons that save all your data as JSON, or your daily totals as CSV. */
export function ExportButtons() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const today = useToday();
  const habitLimit = useHabitLimit();
  const pet = usePetSettings();
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [failed, setFailed] = useState(false);

  const run = async (kind: ExportKind) => {
    setBusy(kind);
    setFailed(false);
    try {
      const data: ExportData = {
        habits: tableToHabits(store.getTable(TABLES.habits), today),
        checkIns: tableToCheckIns(store.getTable(TABLES.checkIns)),
        rests: tableToRests(store.getTable(TABLES.rests)),
        reviews: tableToReviews(store.getTable(TABLES.reviews)),
        focusSessions: tableToSessions(store.getTable(TABLES.focus)),
        urges: tableToUrges(store.getTable(TABLES.urges)),
        dailies: tableToDailies(store.getTable(TABLES.daily)),
        dayLogs: tableToDayLogs(store.getTable(TABLES.daylog)),
        lifeAreas: tableToAreas(store.getTable(TABLES.areas)),
        aims: tableToAims(store.getTable(TABLES.aims)),
        planItems: tableToPlanItems(store.getTable(TABLES.plan)),
        moves: tableToMoves(store.getTable(TABLES.moves)),
        bodyRests: [...tableToRestDays(store.getTable(TABLES.restDays))],
        attention: tableToAttention(store.getTable(TABLES.attention)),
        distractions: tableToDistractions(store.getTable(TABLES.distractions)),
        reflections: tableToReflections(store.getTable(TABLES.reflections)),
        undone: tableToUndone(store.getTable(TABLES.undone)),
        birthYear: typeof store.getValue(VALUES.birthYear) === 'number' ? (store.getValue(VALUES.birthYear) as number) : 0,
        vo2Goal: cleanVo2(store.getValue(VALUES.vo2Goal)),
        moneyMonths: tableToMoneyMonths(store.getTable(TABLES.moneyMonths)),
        books: tableToBooks(store.getTable(TABLES.books)),
        highlights: tableToHighlights(store.getTable(TABLES.highlights)),
        readDays: tableToReadDays(store.getTable(TABLES.readDays)),
        pauses: tableToPauses(store.getTable(TABLES.pauses)),
        people: tableToPeople(store.getTable(TABLES.people)),
        contacts: tableToContacts(store.getTable(TABLES.contacts)),
        notes: tableToNotes(store.getTable(TABLES.notes)),
        resets: tableToResets(store.getTable(TABLES.resets)),
        habitAreas: [...tableToHabitAreas(store.getTable(TABLES.habitAreas))].map(([habitId, areaId]) => ({ habitId, areaId })),
        settings: { habitLimit, petName: pet.name, petColor: pet.color, petHidden: pet.hidden },
      };
      const text =
        kind === 'json'
          ? exportJson(data, { exportedAt: new Date().toISOString(), appVersion: Constants.expoConfig?.version ?? '' })
          : BOM + exportCsv(data);
      await saveTextFile(exportFileName(kind, today), EXPORT_MIME[kind], text, t('export.shareTitle'));
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Button
        label={busy === 'json' ? t('export.working') : t('export.json')}
        accessibilityHint={t('export.jsonHint')}
        disabled={busy !== null}
        onPress={() => void run('json')}
      />
      <Button
        label={busy === 'csv' ? t('export.working') : t('export.csv')}
        accessibilityHint={t('export.csvHint')}
        disabled={busy !== null}
        onPress={() => void run('csv')}
      />
      {failed ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: colors.danger }]}>
          {t('export.failed')}
        </Text>
      ) : null}
    </>
  );
}
