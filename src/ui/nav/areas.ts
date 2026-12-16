import type { Href } from 'expo-router';
import { useValue } from 'tinybase/ui-react';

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
import { VALUES } from '@/store/rows';

import type { IconName } from './Icon';

export type AreaKey =
  'dayLog' | 'energy' | 'plan' | 'body' | 'attention' | 'reading' | 'compass' | 'people' | 'reflect' | 'money' | 'balance';

export type Area = {
  key: AreaKey;
  icon: IconName;
  on: boolean;
  /** Turns the area on. Work-life balance has no switch: it opens its own set-up page instead. */
  plant: (() => void) | Href;
  /** The area's page. */
  href: Href;
};

/**
 * Every optional area in one fixed order, so each keeps the same spot in Life.
 * Breathing and stretching are always there as quick keys, so calm is not an area here.
 * `key` values are keys under `nav` in the areas strings.
 */
export function useAreas(): Area[] {
  const store = useAppStore();
  const balanceOn = useValue(VALUES.balanceOn) === true;
  const one = (key: AreaKey, icon: IconName, on: boolean, plant: Area['plant'], href: Href): Area => ({ key, icon, on, plant, href });
  return [
    one('dayLog', 'daylog', useDayLogOn(), () => setDayLogOn(store, true), '/daylog'),
    one('energy', 'energy', useEnergyOn(), () => setEnergyOn(store, true), '/energy'),
    one('plan', 'plan', usePlanOn(), () => setPlanOn(store, true), '/plan'),
    one('body', 'body', useBodyOn(), () => setBodyOn(store, true), '/body'),
    one('attention', 'attention', useAttentionOn(), () => setAttentionOn(store, true), '/attention'),
    one('reading', 'reading', useReadingOn(), () => setReadingOn(store, true), '/reading'),
    one('compass', 'compass', useCompassOn(), () => setCompassOn(store, true), '/compass'),
    one('people', 'people', usePeopleOn(), () => setPeopleOn(store, true), '/people'),
    one('reflect', 'reflect', useReflectOn(), () => setReflectOn(store, true), '/reflect'),
    one('money', 'money', useMoneyOn(), () => setMoneyOn(store, true), '/money'),
    one('balance', 'balance', balanceOn, '/prefs/work-life', '/balance'),
  ];
}
