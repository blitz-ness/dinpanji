import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { PRIVACY_URL, bugReportUrl, versionLabel } from '@/core/feedback';
import { MAX_HABIT_LIMIT } from '@/core/habits/habit';
import { MAX_PET_NAME_LENGTH, PET_COLORS, type PetColor } from '@/core/pet';
import { setLanguage, type Language } from '@/i18n';
import { supported as remindersSupported } from '@/reminders/notify';
import { setCompassOn, setPlanOn, setDayLogOn, setHabitLimit, setPetColor, setPetHidden, setPetName } from '@/store/actions';
import { useAppStore, useCompassOn, usePlanOn, useDayLogOn, useHabitLimit, usePetSettings } from '@/store/hooks';
import { Button, Card, Choice, Field, Screen, SectionTitle, Stepper } from '@/ui/components';
import { ExportButtons } from '@/ui/export/ExportData';
import { ImportButtons } from '@/ui/import/ImportData';
import { useFormat } from '@/ui/format';
import { SyncSettings } from '@/ui/sync/SyncSettings';
import { useColors } from '@/ui/theme';
import { space, type } from '@/ui/tokens';
import { isCheckOn, setCheckOn } from '@/ui/update/updateCheck';

/** One optional area: an On/Off choice, what it adds, and a way in once it is on. */
function AreaSwitch({
  label,
  hint,
  on,
  onChange,
  open,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (on: boolean) => void;
  open?: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View style={styles.area}>
      <Choice<'on' | 'off'>
        label={label}
        options={[
          { value: 'on', label: t('settings.areaOn') },
          { value: 'off', label: t('settings.areaOff') },
        ]}
        value={on ? 'on' : 'off'}
        onChange={(v) => onChange(v === 'on')}
      />
      <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text>
      {on && open ? <Button kind="quiet" label={t('settings.areaOpen', { name: label })} onPress={open} /> : null}
    </View>
  );
}

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const limit = useHabitLimit();
  const pet = usePetSettings();
  const dayLogOn = useDayLogOn();
  const compassOn = useCompassOn();
  const planOn = usePlanOn();
  const [petName, setPetNameText] = useState(pet.name);
  const [updatesOn, setUpdatesOn] = useState(isCheckOn);
  const app = {
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
    language: i18n.language === 'bn' ? ('bn' as const) : ('en' as const),
  };

  return (
    <Screen back title={t('settings.title')}>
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
      </Card>

      <SectionTitle>{t('settings.areas')}</SectionTitle>
      <Card>
        <Text style={[type.body, { color: colors.text }]}>{t('settings.areasBody')}</Text>
        <AreaSwitch label={t('settings.dayLog')} hint={t('settings.dayLogHint')} on={dayLogOn} onChange={(v) => setDayLogOn(store, v)} />
        <AreaSwitch
          label={t('settings.compass')}
          hint={t('settings.compassHint')}
          on={compassOn}
          onChange={(v) => setCompassOn(store, v)}
          open={() => router.push('/compass')}
        />
        <AreaSwitch
          label={t('settings.plan')}
          hint={t('settings.planHint')}
          on={planOn}
          onChange={(v) => setPlanOn(store, v)}
          open={() => router.push('/plan')}
        />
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
      <Card>
        <ExportButtons />
      </Card>
      <Card>
        <ImportButtons />
      </Card>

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

const styles = StyleSheet.create({
  area: { gap: space.xs },
});
