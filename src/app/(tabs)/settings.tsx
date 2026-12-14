import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { versionLabel } from '@/core/feedback';
import { setLanguage, type Language } from '@/i18n';
import {
  useAdhdOn,
  useAttentionOn,
  useBodyOn,
  useCompassOn,
  useDayLogOn,
  useCalmOn,
  useEnergyOn,
  useHabitLimit,
  useMoneyOn,
  usePeopleOn,
  usePetSettings,
  usePlanOn,
  useReadingOn,
  useReflectOn,
} from '@/store/hooks';
import { VALUES } from '@/store/rows';
import { Card, Choice, MenuRow, Screen } from '@/ui/components';
import { useFormat } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

/** Settings as a short menu: language stays here, everything else opens its own page. */
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const limit = useHabitLimit();
  const pet = usePetSettings();
  const adhdOn = useAdhdOn();
  const workOn = useValue(VALUES.balanceOn) === true;
  const areasOn = [
    useDayLogOn(),
    useEnergyOn(),
    useCalmOn(),
    useCompassOn(),
    usePlanOn(),
    useBodyOn(),
    useAttentionOn(),
    useReflectOn(),
    usePeopleOn(),
    useReadingOn(),
    useMoneyOn(),
  ].filter(Boolean).length;
  const open = (href: Href) => () => router.push(href);
  const version = versionLabel({
    version: Constants.expoConfig?.version ?? '',
    build: Application.nativeBuildVersion,
  });

  return (
    <Screen large title={t('settings.title')}>
      <Card>
        <Choice<Language>
          label={t('settings.language')}
          options={[
            { value: 'en', label: 'English' },
            { value: 'bn', label: 'বাংলা' },
          ]}
          value={i18n.language === 'bn' ? 'bn' : 'en'}
          onChange={setLanguage}
        />
      </Card>

      <Card>
        <MenuRow icon="🙂" title={t('settings.profile')} detail={t('settings.profileSub')} onPress={open('/profile')} />
        <MenuRow icon="💚" title={t('settings.health')} detail={t('settings.healthSub')} onPress={open('/health')} />
      </Card>

      <Card>
        <MenuRow
          icon="🧭"
          title={t('settings.areas')}
          detail={areasOn === 0 ? t('settings.areasNone') : t('settings.areasOn', { count: areasOn, n: f.number(areasOn) })}
          onPress={open('/prefs/areas')}
        />
        <MenuRow
          icon="⚡"
          title={t('settings.adhd')}
          detail={adhdOn ? t('settings.adhdOn') : t('settings.adhdSub')}
          onPress={open('/prefs/focus-support')}
        />
        <MenuRow
          icon="⚖️"
          title={t('settings.work')}
          detail={workOn ? t('settings.workOn') : t('settings.workSub')}
          onPress={open('/prefs/work-life')}
        />
        <MenuRow
          icon="🐾"
          title={t('settings.pet')}
          detail={pet.hidden ? t('settings.petSubHidden') : t('settings.petSub')}
          onPress={open('/prefs/pet')}
        />
        <MenuRow
          icon="🌱"
          title={t('settings.habits')}
          detail={t('settings.habitsSub', { limit: f.number(limit) })}
          onPress={open('/prefs/habits')}
        />
      </Card>

      <Card>
        <MenuRow icon="💾" title={t('settings.dataRow')} detail={t('settings.dataSub')} onPress={open('/prefs/data')} />
        <MenuRow icon="💬" title={t('settings.help')} detail={t('settings.helpSub')} onPress={open('/prefs/help')} />
      </Card>

      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>{t('settings.about', { version })}</Text>
    </Screen>
  );
}
