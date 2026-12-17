import { describe, expect, it } from 'vitest';

import { habit } from '../test/fixtures';
import { moveSlot, placesOf, slotsOf, type Slot } from './arrange';

const HABITS = [
  habit({ id: 'walk', name: 'Walk', order: 0, timeOfDay: 'morning', reminders: ['09:00'] }),
  habit({ id: 'pray', name: 'Pray', order: 1, timeOfDay: 'morning', reminders: ['06:00'] }),
  habit({ id: 'read', name: 'Read', order: 2, timeOfDay: 'evening' }),
  habit({ id: 'old', name: 'Old', order: 3, timeOfDay: 'evening', archived: true }),
];
const show = (slots: Slot[]) => slots.map((s) => s.habit?.id ?? `# ${s.part}`);

describe('arranging habits', () => {
  it('starts as Today shows them: by reminder, or by hand once they were moved', () => {
    expect(show(slotsOf(HABITS, false))).toEqual(['# morning', 'pray', 'walk', '# afternoon', '# evening', 'read', '# anytime']);
    expect(show(slotsOf(HABITS, true)).slice(0, 3)).toEqual(['# morning', 'walk', 'pray']);
  });

  it('moves a habit within its part of the day', () => {
    const places = placesOf(moveSlot(slotsOf(HABITS, false), 2, 1));
    expect(places).toEqual([
      { id: 'walk', timeOfDay: 'morning', order: 0 },
      { id: 'pray', timeOfDay: 'morning', order: 1 },
      { id: 'read', timeOfDay: 'evening', order: 2 },
    ]);
  });

  it('gives a habit moved past a heading that part of the day, also an empty one', () => {
    const slots = slotsOf(HABITS, false);
    expect(placesOf(moveSlot(slots, 2, 3))[1]).toEqual({ id: 'walk', timeOfDay: 'afternoon', order: 1 });
    expect(placesOf(moveSlot(slots, 1, 6)).at(-1)).toEqual({ id: 'pray', timeOfDay: 'anytime', order: 2 });
  });

  it('keeps the first heading first, stops at the ends and never moves a heading', () => {
    const slots = slotsOf(HABITS, false);
    expect(show(moveSlot(slots, 5, -4)).slice(0, 2)).toEqual(['# morning', 'read']);
    expect(show(moveSlot(slots, 1, 99)).at(-1)).toBe('pray');
    expect(moveSlot(slots, 3, 1)).toEqual(slots);
    expect(moveSlot(slots, 99, 1)).toEqual(slots);
  });

  it('loses and repeats no habit, whatever moves where', () => {
    const slots = slotsOf(HABITS, false);
    for (let from = -1; from <= slots.length; from++)
      for (let to = -2; to <= slots.length + 1; to++)
        expect(
          placesOf(moveSlot(slots, from, to))
            .map((p) => p.id)
            .sort(),
        ).toEqual(['pray', 'read', 'walk']);
  });
});
