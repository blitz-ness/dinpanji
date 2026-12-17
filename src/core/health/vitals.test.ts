import { describe, expect, it } from 'vitest';

import { cleanVital, normaliseVitals, summariseVitals, vitalDays, latestVital } from './vitals';

describe('cleanVital', () => {
  it('keeps readings in range and rounds to the field', () => {
    expect(cleanVital('weight', 68.24)).toBe(68.2);
    expect(cleanVital('steps', 6240.6)).toBe(6241);
    expect(cleanVital('spo2', 101)).toBe(0);
    expect(cleanVital('hrAvg', Number.NaN)).toBe(0);
    expect(cleanVital('temp', '37')).toBe(0);
  });
});

describe('normaliseVitals', () => {
  it('drops bad fields and empty rows', () => {
    expect(normaliseVitals('2026-12-14', { steps: 5000, spo2: 20, junk: 3 })).toEqual({ day: '2026-12-14', steps: 5000 });
    expect(normaliseVitals('2026-12-14', { spo2: 20 })).toBeNull();
    expect(normaliseVitals('not a day', { steps: 5000 })).toBeNull();
  });
});

describe('vitalDays', () => {
  it('ends today, oldest first', () => {
    expect(vitalDays('2026-12-15', 3)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']);
  });
});

describe('summariseVitals', () => {
  it('gives the latest reading, this week and the change from last week', () => {
    const rows = [
      { day: '2026-12-02', steps: 4000, weight: 70 },
      { day: '2026-12-05', steps: 6000 },
      { day: '2026-12-10', steps: 8000, weight: 69.5 },
      { day: '2026-12-14', steps: 10000 },
    ];
    const s = summariseVitals(rows, '2026-12-15');
    const steps = s.find((x) => x.field === 'steps');
    expect(steps).toEqual({ field: 'steps', latest: 10000, latestDay: '2026-12-14', week: 9000, change: 4000 });
    const weight = s.find((x) => x.field === 'weight');
    expect(weight).toEqual({ field: 'weight', latest: 69.5, latestDay: '2026-12-10', week: 69.5, change: -0.5 });
  });

  it('leaves out fields with nothing in the last 30 days and days after today', () => {
    const s = summariseVitals(
      [
        { day: '2026-10-01', hrAvg: 70 },
        { day: '2026-12-16', steps: 100 },
      ],
      '2026-12-15',
    );
    expect(s).toEqual([]);
  });

  it('has no change when last week has no reading', () => {
    const s = summariseVitals([{ day: '2026-12-15', water: 1500 }], '2026-12-15');
    expect(s[0]?.change).toBeNull();
  });
});

describe('latestVital', () => {
  it('takes the newest day that has the field', () => {
    const rows = [
      { day: '2026-12-10', vo2max: 41.5 },
      { day: '2026-12-12', steps: 900 },
      { day: '2026-12-08', vo2max: 39 },
    ];
    expect(latestVital(rows, 'vo2max')).toBe(41.5);
    expect(latestVital(rows, 'glucose')).toBe(0);
  });
});
