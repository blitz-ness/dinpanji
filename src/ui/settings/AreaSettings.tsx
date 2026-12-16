import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { requestPermission } from '@/reminders/notify';
import {
  setAttentionOn,
  setBodyOn,
  setCompassOn,
  setDayLogOn,
  setEnergyOn,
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
  useEnergyOn,
  useMoneyOn,
  usePeopleOn,
  usePlanOn,
  useReadingOn,
  useReflectOn,
} from '@/store/hooks';

import { Toggle } from '../components';
import { useColors } from '../theme';
import { space, type } from '../tokens';

const allow = () => void requestPermission().catch(() => undefined);

/** One optional area: a switch with what it adds. Once on, the area has its own tile in the Garden. */
function AreaSwitch({ name, on, onChange }: { name: string; on: boolean; onChange: (on: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.area}>
      <Toggle
        label={t(`areaSettings.${name}`)}
        hint={t(`areaSettings.${name}Hint`)}
        value={on}
        onChange={(v) => {
          onChange(v);
          // The area is asked about at a fitting time, so this is the moment to ask for notifications.
          if (v) allow();
        }}
      />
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
  const energyOn = useEnergyOn();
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
      <AreaSwitch name="energy" on={energyOn} onChange={(v) => setEnergyOn(store, v)} />
      <AreaSwitch name="compass" on={compassOn} onChange={(v) => setCompassOn(store, v)} />
      <AreaSwitch name="plan" on={planOn} onChange={(v) => setPlanOn(store, v)} />
      <AreaSwitch name="body" on={bodyOn} onChange={(v) => setBodyOn(store, v)} />
      <AreaSwitch name="attention" on={attentionOn} onChange={(v) => setAttentionOn(store, v)} />
      <AreaSwitch name="reflect" on={reflectOn} onChange={(v) => setReflectOn(store, v)} />
      <AreaSwitch name="people" on={peopleOn} onChange={(v) => setPeopleOn(store, v)} />
      <AreaSwitch name="reading" on={readingOn} onChange={(v) => setReadingOn(store, v)} />
      <AreaSwitch name="money" on={moneyOn} onChange={(v) => setMoneyOn(store, v)} />
    </>
  );
}

const styles = StyleSheet.create({ area: { gap: space.xs } });
