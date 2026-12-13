import { useTranslation } from 'react-i18next';

import { hoursAndMinutes } from '@/core/focus/focus';
import { useFormat } from '@/ui/format';

/** "1 h 25 min" and a "24:59" countdown, in the person's language. */
export function useFocusFormat() {
  const { t } = useTranslation();
  const f = useFormat();
  const two = (n: number) => (n < 10 ? `${f.number(0)}${f.number(n)}` : f.number(n));
  return {
    duration: (minutes: number) => {
      const { hours, minutes: m } = hoursAndMinutes(minutes);
      return hours > 0 ? t('focus.hm', { h: f.number(hours), m: f.number(m) }) : t('focus.m', { m: f.number(m) });
    },
    clock: (ms: number) => {
      const total = Math.max(0, Math.ceil(ms / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      return h > 0 ? `${f.number(h)}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
    },
  };
}
