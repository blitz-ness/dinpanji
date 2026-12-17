import { describe, expect, it } from 'vitest';

import {
  dateOfWeek,
  energyRecent,
  energyTop,
  ikigaiOf,
  normaliseNote,
  notesOf,
  playedInWeek,
  singleId,
  valuesOf,
  winFor,
  type Note,
} from './notes';

const note = (over: Partial<Note> & Pick<Note, 'id' | 'kind'>): Note => ({ day: '2026-12-10', text: 'x', tag: '', done: false, ...over });

describe('book notes', () => {
  it('reads rows and drops ones whose tag or id does not fit their kind', () => {
    expect(normaliseNote('ikigai-love', { kind: 'ikigai', day: '2026-12-01', text: ' Teaching  kids ', tag: 'love' })).toEqual({
      id: 'ikigai-love',
      kind: 'ikigai',
      day: '2026-12-01',
      text: 'Teaching kids',
      tag: 'love',
      done: false,
    });
    expect(normaliseNote('x', { kind: 'ikigai', day: '2026-12-01', text: 'a', tag: 'love' })).toBeNull();
    expect(normaliseNote('ikigai-fun', { kind: 'ikigai', day: '2026-12-01', text: 'a', tag: 'fun' })).toBeNull();
    expect(normaliseNote('w1', { kind: 'worry', day: '2026-12-01', text: 'rent', tag: 'maybe' })).toBeNull();
    expect(normaliseNote('w1', { kind: 'win', day: '2026-12-01', text: '  ' })).toBeNull();
    expect(normaliseNote('value-kindness', { kind: 'value', day: '2026-12-01', tag: 'kindness' })?.text).toBe('');
    expect(normaliseNote('craving-2026-12-01', { kind: 'craving', day: '2026-12-01', tag: '6' })).toBeNull();
    expect(normaliseNote('season-2026-hemonto', { kind: 'season', day: '2026-12-20', text: 'ok', tag: '2026-hemonto' })).not.toBeNull();
    expect(normaliseNote('e1', { kind: 'energy', day: '2026-12-01', text: 'a'.repeat(80), tag: 'give' })?.text).toHaveLength(40);
    expect(singleId('craving', '', '2026-12-01')).toBe('craving-2026-12-01');
    expect(singleId('win', '')).toBeNull();
  });

  it('keeps one line of who you are, one play count a day and one date a week', () => {
    expect(normaliseNote('iam', { kind: 'iam', day: '2026-12-01', text: ' Someone who  reads ' })?.text).toBe('Someone who reads');
    expect(normaliseNote('x', { kind: 'play', day: '2026-12-01', text: 'Guitar' })).toBeNull();
    const played = (tag: string) => normaliseNote('played-2026-12-01', { kind: 'played', day: '2026-12-01', tag });
    expect(played('45')?.tag).toBe('45');
    for (const tag of ['0', '601', '4.5', '', 'x']) expect(played(tag)).toBeNull();
    expect(normaliseNote('date-2026-12-12', { kind: 'date', day: '2026-12-14', text: 'Museum', tag: '2026-12-12' })).not.toBeNull();
    expect(normaliseNote('date-soon', { kind: 'date', day: '2026-12-14', text: 'Museum', tag: 'soon' })).toBeNull();
  });

  it("finds this week's date and play, also after the week start changed", () => {
    const notes = [
      note({ id: 'date-2026-12-12', kind: 'date', tag: '2026-12-12', day: '2026-12-12' }),
      note({ id: 'played-2026-12-11', kind: 'played', tag: '90', day: '2026-12-11', text: '' }),
      note({ id: 'played-2026-12-12', kind: 'played', tag: '30', day: '2026-12-12', text: '' }),
      note({ id: 'played-2026-12-14', kind: 'played', tag: '20', day: '2026-12-14', text: '' }),
    ];
    // 12 December 2026 is a Saturday.
    expect(dateOfWeek(notes, '2026-12-18', 6)?.id).toBe('date-2026-12-12');
    expect(dateOfWeek(notes, '2026-12-19', 6)).toBeNull();
    expect(dateOfWeek(notes, '2026-12-12', 0)?.id).toBe('date-2026-12-12');
    expect(playedInWeek(notes, '2026-12-18', 6)).toBe(50);
    expect(playedInWeek(notes, '2026-12-12', 6)).toBe(30);
  });

  it('gathers ikigai answers and values', () => {
    const notes = [
      note({ id: 'ikigai-love', kind: 'ikigai', tag: 'love', text: 'Teaching' }),
      note({ id: 'value-courage', kind: 'value', tag: 'courage', text: '' }),
      note({ id: 'value-honesty', kind: 'value', tag: 'honesty', text: '' }),
    ];
    expect(ikigaiOf(notes)).toEqual({ love: 'Teaching', good: '', need: '', paid: '', purpose: '' });
    expect(valuesOf(notes)).toEqual(['honesty', 'courage']);
  });

  it('picks one earlier win per day, the same all day', () => {
    const wins = [note({ id: 'a', kind: 'win', day: '2026-12-01' }), note({ id: 'b', kind: 'win', day: '2026-12-02' })];
    expect(winFor(wins, '2026-12-01')).toBeNull();
    const a = winFor(wins, '2026-12-10');
    expect(a).not.toBeNull();
    expect(winFor(wins, '2026-12-10')).toBe(a);
    expect(winFor(wins, '2026-12-11')).not.toBe(a);
    expect(winFor([], '2026-12-10')).toBeNull();
  });

  it('counts what gives and drains energy over the last month, newest first for quick picks', () => {
    const notes = [
      note({ id: '1', kind: 'energy', tag: 'give', text: 'Long walk', day: '2026-12-01' }),
      note({ id: '2', kind: 'energy', tag: 'give', text: 'long walk', day: '2026-12-05' }),
      note({ id: '3', kind: 'energy', tag: 'give', text: 'Tea with Ma', day: '2026-12-06' }),
      note({ id: '4', kind: 'energy', tag: 'drain', text: 'Meetings', day: '2026-12-06' }),
      note({ id: '5', kind: 'energy', tag: 'drain', text: 'Old', day: '2026-10-01' }),
    ];
    const top = energyTop(notes, '2026-12-10');
    expect(top.give).toEqual([
      { text: 'Long walk', count: 2 },
      { text: 'Tea with Ma', count: 1 },
    ]);
    expect(top.drain).toEqual([{ text: 'Meetings', count: 1 }]);
    expect(energyRecent(notes, 'give')).toEqual(['Tea with Ma', 'long walk']);
    expect(notesOf(notes, 'energy')[0]?.id).toBe('3');
  });
});
