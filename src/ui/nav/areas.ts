import type { Href } from 'expo-router';
import { useValue } from 'tinybase/ui-react';

import {
  setAttentionOn,
  setBodyOn,
  setCalmOn,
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
  useCalmOn,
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

/** Where a tile goes: a screen, or a bud on Today that opens that area's card in place. */
export type Door = { href: Href } | { bud: BudName };

export type BudName = 'daylog' | 'energy' | 'calm' | 'plan' | 'body' | 'attention' | 'balance' | 'reading' | 'reflect';

export type AreaKey =
  | 'dayLog'
  | 'energy'
  | 'calm'
  | 'plan'
  | 'body'
  | 'attention'
  | 'reading'
  | 'compass'
  | 'people'
  | 'reflect'
  | 'money'
  | 'balance';

export type Area = {
  key: AreaKey;
  icon: IconName;
  on: boolean;
  /** Turns the area on. Work-life balance has no switch: it opens its own set-up page instead. */
  plant: (() => void) | Href;
  /** The tiles the area puts in the Garden once it is on. Calm puts two: breathing and stretching. */
  tiles: { name: string; icon: IconName; door: Door }[];
  /** The area's bud on Today, if its card has one. */
  bud?: BudName;
};

/**
 * Every optional area in one fixed order, so each keeps the same spot in the Garden and on Today.
 * `name` values are keys under `nav` in the areas strings.
 */
export function useAreas(): Area[] {
  const store = useAppStore();
  const balanceOn = useValue(VALUES.balanceOn) === true;
  const one = (key: AreaKey, icon: IconName, on: boolean, plant: Area['plant'], door: Door, bud?: BudName): Area => ({
    key,
    icon,
    on,
    plant,
    tiles: [{ name: key, icon, door }],
    bud,
  });
  return [
    one('dayLog', 'daylog', useDayLogOn(), () => setDayLogOn(store, true), { bud: 'daylog' }, 'daylog'),
    one('energy', 'energy', useEnergyOn(), () => setEnergyOn(store, true), { bud: 'energy' }, 'energy'),
    {
      key: 'calm',
      icon: 'calm',
      on: useCalmOn(),
      plant: () => setCalmOn(store, true),
      tiles: [
        { name: 'breathe', icon: 'calm', door: { href: '/breathe' } },
        { name: 'stretch', icon: 'stretch', door: { href: '/stretch' } },
      ],
      bud: 'calm',
    },
    one('plan', 'plan', usePlanOn(), () => setPlanOn(store, true), { href: '/plan' }, 'plan'),
    one('body', 'body', useBodyOn(), () => setBodyOn(store, true), { href: '/body' }, 'body'),
    one('attention', 'attention', useAttentionOn(), () => setAttentionOn(store, true), { href: '/attention' }, 'attention'),
    one('reading', 'reading', useReadingOn(), () => setReadingOn(store, true), { href: '/reading' }, 'reading'),
    one('compass', 'compass', useCompassOn(), () => setCompassOn(store, true), { href: '/compass' }),
    one('people', 'people', usePeopleOn(), () => setPeopleOn(store, true), { href: '/people' }),
    one('reflect', 'reflect', useReflectOn(), () => setReflectOn(store, true), { href: '/reflect' }, 'reflect'),
    one('money', 'money', useMoneyOn(), () => setMoneyOn(store, true), { href: '/money' }),
    one('balance', 'balance', balanceOn, '/prefs/work-life', { href: '/balance' }, 'balance'),
  ];
}
