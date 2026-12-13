export type Greeting = 'morning' | 'afternoon' | 'evening' | 'night';

/** Which greeting fits the hour: morning from 5, afternoon from 12, evening from 17, night from 21. */
export function greetingKey(hour: number): Greeting {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}
