/**
 * How you are today, as the pet shows it. It keeps you company in it: bouncy when you have energy,
 * slow when you are tired, close when your mood has been low. It never looks sad about you.
 */
import type { Charge } from '../charge/charge';
import { LOW_MOOD, needsCompany, type DayLog } from '../daylog/daylog';
import type { DayKey } from '../dates';

export type PetCondition = 'lively' | 'steady' | 'tired' | 'tender';

/** With nothing logged or read it is steady: no data says nothing about you. */
export function petCondition(level: Charge['level'] | null, dayLogs: readonly DayLog[], today: DayKey): PetCondition {
  const mood = dayLogs.find((d) => d.day === today)?.mood ?? 0;
  // What you said about today goes before the days behind it.
  if (mood > 0 ? mood <= LOW_MOOD : needsCompany(dayLogs, today)) return 'tender';
  return level === 'high' ? 'lively' : level === 'low' ? 'tired' : 'steady';
}
