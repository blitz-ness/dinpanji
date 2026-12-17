/** Your pay, in this device's own storage only: it never syncs and is in no export. */
import { normalisePay, type Pay } from '@/core/money/money';

import { getLocal, removeLocal, setLocal } from './local';

const KEY = 'pay';

export function readPay(): Pay | null {
  try {
    return normalisePay(JSON.parse(getLocal(KEY) ?? 'null'));
  } catch {
    return null;
  }
}

export function writePay(pay: Pay | null): void {
  if (pay) setLocal(KEY, JSON.stringify(pay));
  else removeLocal(KEY);
}
