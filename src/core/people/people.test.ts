import { describe, expect, it } from 'vitest';

import {
  byCloseness,
  carerDays,
  goneQuiet,
  lastInTouch,
  normaliseContact,
  normalisePerson,
  peopleThisWeek,
  type Contact,
  type Person,
} from './people';

const person = (id: string, over: Partial<Person> = {}): Person => ({
  id,
  name: id,
  every: 14,
  close: false,
  note: '',
  since: '2026-11-01',
  ...over,
});
const contact = (personId: string, day: string, id = `${personId}${day}`): Contact => ({ id, personId, day, kind: 'talked' });

describe('normalise', () => {
  it('keeps a person and cleans the fields', () => {
    expect(normalisePerson('a', { name: '  Rahim  ', every: 30, close: true, since: '2026-12-01' })).toEqual({
      id: 'a',
      name: 'Rahim',
      every: 30,
      close: true,
      note: '',
      since: '2026-12-01',
    });
    expect(normalisePerson('a', { name: 'X', every: 5, since: '2026-12-01' })?.every).toBe(0);
    expect(normalisePerson('a', { name: '', since: '2026-12-01' })).toBeNull();
    expect(normalisePerson('a', { name: 'X' })).toBeNull();
  });
  it('keeps a contact and defaults its kind', () => {
    expect(normaliseContact('c', { personId: 'a', day: '2026-12-01', kind: 'odd' })).toEqual({
      id: 'c',
      personId: 'a',
      day: '2026-12-01',
      kind: 'talked',
    });
    expect(normaliseContact('c', { day: '2026-12-01' })).toBeNull();
  });
});

describe('in touch', () => {
  const people = [person('a'), person('b', { every: 7 }), person('c', { every: 0 }), person('d', { every: 30, since: '2026-12-10' })];
  const contacts = [contact('a', '2026-11-20'), contact('a', '2026-12-05'), contact('b', '2026-11-25'), contact('c', '2026-10-01')];

  it('finds the last day in touch', () => {
    expect(lastInTouch(contacts, '2026-12-13').get('a')).toBe('2026-12-05');
    expect(lastInTouch(contacts, '2026-12-01').get('a')).toBe('2026-11-20');
  });
  it('lists who has gone quiet, the longest past due first, never someone without a nudge', () => {
    const quiet = goneQuiet(people, contacts, '2026-12-13');
    expect(quiet.map((q) => q.person.id)).toEqual(['b']);
    expect(quiet[0]).toMatchObject({ days: 18, ever: true });
    const later = goneQuiet(people, contacts, '2026-12-25');
    expect(later.map((q) => q.person.id)).toEqual(['b', 'a']);
  });
  it('counts from the day added when there is no contact yet', () => {
    expect(goneQuiet([person('d', { every: 7, since: '2026-12-01' })], [], '2026-12-08')[0]).toMatchObject({ days: 7, ever: false });
  });
  it('counts people this week and days for the pet', () => {
    expect(peopleThisWeek([...contacts, contact('b', '2026-12-07')], '2026-12-13')).toBe(1);
    expect(carerDays([contact('a', '2026-12-01'), contact('b', '2026-12-01'), contact('a', '2026-12-02')], '2026-12-13')).toBe(2);
  });
  it('puts the people you could call at night first', () => {
    expect(byCloseness([person('z', { close: true }), person('a')]).map((p) => p.id)).toEqual(['z', 'a']);
  });
});
