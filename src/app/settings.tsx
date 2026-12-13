import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text } from 'react-native';

import { PRIVACY_URL, bugReportUrl, versionLabel } from '@/core/feedback';
import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { MAX_PET_NAME_LENGTH, PET_COLORS, type PetColor } from '@/core/pet';
import { setLanguage, type Language } from '@/i18n';
import { AreaStrings } from '@/i18n/AreaStrings';
import { supported as remindersSupported } from '@/reminders/notify';
import { setHabitLimit, setPetColor, setPetHidden, setPetName } from '@/store/actions';
import { useAppStore, useHabitLimit, usePetSettings } from '@/store/hooks';
import { Button, Card, Choice, Field, Screen, SectionTitle, Stepper } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { SyncSettings } from '@/ui/sync/SyncSettings';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';
import { isCheckOn, setCheckOn } from '@/ui/update/updateCheck';

// Export and import load when the screen shows them, so their code stays out of
// every page's first load on the web.
const ExportButtons = lazy(() => import('@/ui/export/ExportData').then((m) => ({ default: m.ExportButtons })));
const ImportButtons = lazy(() => import('@/ui/import/ImportData').then((m) => ({ default: m.ImportButtons })));
const AreaSettings = lazy(() => import('@/ui/settings/AreaSettings').then((m) => ({ default: m.AreaSettings })));

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const limit = useHabitLimit();
  const pet = usePetSettings();
  const [petName, setPetNameText] = useState(pet.name);
  const [updatesOn, setUpdatesOn] = useState(isCheckOn);
  const app = {
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
    language: i18n.language === 'bn' ? ('bn' as const) : ('en' as const),
  };

  return (
    <Screen back title={t('settings.title')}>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.profileBody')}</Text>
        <Button label={t('settings.profile')} onPress={() => router.push('/profile')} />
      </Card>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.healthBody')}</Text>
        <Button label={t('settings.health')} onPress={() => router.push('/health')} />
      </Card>

      <SectionTitle>{t('settings.language')}</SectionTitle>
      <Card>
        <Choice<Language>
          options={[
            { value: 'en', label: 'English' },
            { value: 'bn', label: 'বাংলা' },
          ]}
          value={i18n.language === 'bn' ? 'bn' : 'en'}
          onChange={setLanguage}
        />
      </Card>

      <SectionTitle>{t('settings.focus')}</SectionTitle>
      <Card>
        <Stepper
          label={t('settings.limit')}
          value={limit}
          min={1}
          max={MAX_HABIT_LIMIT}
          onChange={(v) => setHabitLimit(store, v)}
          format={f.number}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.limitHint')}</Text>
        <Button
          kind="quiet"
          label={t('settings.season')}
          accessibilityHint={t('settings.seasonHint')}
          onPress={() => router.push('/pause')}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.seasonHint')}</Text>
      </Card>

      <SectionTitle>{t('settings.areas')}</SectionTitle>
      <Card>
        <AreaStrings>
          <AreaSettings />
        </AreaStrings>
      </Card>

      <SectionTitle>{t('settings.pet')}</SectionTitle>
      <Card>
        <Field
          label={t('settings.petName')}
          placeholder={t('pet.defaultName')}
          value={petName}
          maxLength={MAX_PET_NAME_LENGTH}
          onChangeText={(v) => {
            setPetNameText(v);
            setPetName(store, v);
          }}
        />
        <Choice<PetColor>
          label={t('settings.petColor')}
          options={PET_COLORS.map((c) => ({ value: c, label: t(`petColor.${c}`) }))}
          value={pet.color}
          onChange={(c) => setPetColor(store, c)}
        />
        <Choice<'show' | 'hide'>
          label={t('settings.petShow')}
          options={[
            { value: 'show', label: t('settings.petShowOn') },
            { value: 'hide', label: t('settings.petShowOff') },
          ]}
          value={pet.hidden ? 'hide' : 'show'}
          onChange={(v) => setPetHidden(store, v === 'hide')}
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.petHint')}</Text>
      </Card>

      <SectionTitle>{t('settings.reminders')}</SectionTitle>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>
          {remindersSupported ? t('settings.remindersPhone') : t('settings.remindersWeb')}
        </Text>
      </Card>

      <SectionTitle>{t('settings.data')}</SectionTitle>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.dataBody')}</Text>
        <Button label={t('backups.open')} onPress={() => router.push('/backups')} />
      </Card>
      <Suspense fallback={null}>
        <Card>
          <ExportButtons />
        </Card>
        <Card>
          <ImportButtons />
        </Card>
      </Suspense>

      <SectionTitle>{t('settings.sync')}</SectionTitle>
      <SyncSettings />

      <SectionTitle>{t('settings.help')}</SectionTitle>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.helpBody')}</Text>
        <Button
          label={t('settings.report')}
          accessibilityHint={t('settings.reportHint')}
          onPress={() => void Linking.openURL(bugReportUrl(app))}
        />
        <Button label={t('settings.privacy')} onPress={() => void Linking.openURL(PRIVACY_URL)} />
        {Platform.OS === 'android' ? (
          <>
            <Choice<'on' | 'off'>
              label={t('settings.updates')}
              options={[
                { value: 'on', label: t('settings.updatesOn') },
                { value: 'off', label: t('settings.updatesOff') },
              ]}
              value={updatesOn ? 'on' : 'off'}
              onChange={(value) => {
                setCheckOn(value === 'on');
                setUpdatesOn(value === 'on');
              }}
            />
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.updatesHint')}</Text>
          </>
        ) : null}
      </Card>

      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
        {t('settings.about', { version: versionLabel(app) })}
      </Text>
    </Screen>
  );
}
