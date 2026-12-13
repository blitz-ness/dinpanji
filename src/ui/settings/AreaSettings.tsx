import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  setAttentionOn,
  setBodyOn,
  setCompassOn,
  setDayLogOn,
  setMoneyOn,
  setPeopleOn,
  setPlanOn,
  setReadingOn,
  setReflectOn,
} from '@/store/actions';
import {
  useAppStore,
  useAttentionOn,
  useBodyOn,
  useCompassOn,
  useDayLogOn,
  useMoneyOn,
  usePeopleOn,
  usePlanOn,
  useReadingOn,
  useReflectOn,
} from '@/store/hooks';

import { Button, Choice } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** One optional area: an On/Off choice, what it adds, and a way in once it is on. */
function AreaSwitch({ name, on, onChange, href }: { name: string; on: boolean; onChange: (on: boolean) => void; href?: Href }) {
  const { t } = useTranslation();
  const colors = useColors();
  const label = t(`areaSettings.${name}`);
  return (
    <View style={styles.area}>
      <Choice<'on' | 'off'>
        label={label}
        options={[
          { value: 'on', label: t('areaSettings.areaOn') },
          { value: 'off', label: t('areaSettings.areaOff') },
        ]}
        value={on ? 'on' : 'off'}
        onChange={(v) => onChange(v === 'on')}
      />
      <Text style={[type.caption, { color: colors.textMuted }]}>{t(`areaSettings.${name}Hint`)}</Text>
      {on && href ? <Button kind="quiet" label={t('areaSettings.areaOpen', { name: label })} onPress={() => router.push(href)} /> : null}
    </View>
  );
}

/**
 * The optional areas in Settings. Loaded on its own, with the areas' strings,
 * so the rest of Settings and every other screen stay small.
 */
export function AreaSettings() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const dayLogOn = useDayLogOn();
  const compassOn = useCompassOn();
  const planOn = usePlanOn();
  const bodyOn = useBodyOn();
  const attentionOn = useAttentionOn();
  const reflectOn = useReflectOn();
  const readingOn = useReadingOn();
  const moneyOn = useMoneyOn();
  const peopleOn = usePeopleOn();
  return (
    <>
      <Text style={[type.body, { color: colors.text }]}>{t('areaSettings.areasBody')}</Text>
      <AreaSwitch name="dayLog" on={dayLogOn} onChange={(v) => setDayLogOn(store, v)} />
      <AreaSwitch name="compass" on={compassOn} onChange={(v) => setCompassOn(store, v)} href="/compass" />
      <AreaSwitch name="plan" on={planOn} onChange={(v) => setPlanOn(store, v)} href="/plan" />
      <AreaSwitch name="body" on={bodyOn} onChange={(v) => setBodyOn(store, v)} href="/body" />
      <AreaSwitch name="attention" on={attentionOn} onChange={(v) => setAttentionOn(store, v)} href="/attention" />
      <AreaSwitch name="reflect" on={reflectOn} onChange={(v) => setReflectOn(store, v)} href="/reflect" />
      <AreaSwitch name="people" on={peopleOn} onChange={(v) => setPeopleOn(store, v)} href="/people" />
      <AreaSwitch name="reading" on={readingOn} onChange={(v) => setReadingOn(store, v)} href="/reading" />
      <AreaSwitch name="money" on={moneyOn} onChange={(v) => setMoneyOn(store, v)} href="/money" />
    </>
  );
}

const styles = StyleSheet.create({ area: { gap: space.xs } });
