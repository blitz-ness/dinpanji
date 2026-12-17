import { describe, expect, it } from 'vitest';

import { bubbleSide, introDue, lightOn, tourPlace } from './guide';

const PHONE = { width: 390, height: 844 };

describe('the intro', () => {
  it('plays once, on Today, for someone with nothing in the app', () => {
    expect(introDue(false, 0, '/')).toBe(true);
    expect(introDue(true, 0, '/')).toBe(false);
    expect(introDue(false, 2, '/')).toBe(false);
    expect(introDue(false, 0, '/settings')).toBe(false);
  });
});

describe('the tour', () => {
  it('ends when something else opens another page, and not while it turns to its own', () => {
    expect(tourPlace('/settings', '/settings', '/')).toBe('going');
    expect(tourPlace('/settings', '/', '/')).toBe('there');
    expect(tourPlace('/', '/trends', '/trends')).toBe('there');
    expect(tourPlace('/', '/', '/')).toBe('there');
    // Arrived, or still on the way, and then a link or a notification opens a page.
    expect(tourPlace('/trends', '/habit/h1', '/trends')).toBe('left');
    expect(tourPlace('/', '/habit/h1', '/trends')).toBe('left');
    // Back on the page before it, after arriving.
    expect(tourPlace('/trends', '/', '/trends')).toBe('left');
  });

  it('lights up a button with some room around it, inside the screen', () => {
    expect(lightOn({ x: 100, y: 200, width: 44, height: 44 }, PHONE)).toEqual({ x: 92, y: 192, width: 60, height: 60 });
    expect(lightOn({ x: 0, y: 800, width: 390, height: 40 }, PHONE)).toEqual({ x: 0, y: 792, width: 390, height: 52 });
  });

  it('lights up nothing when the button is off the screen or not drawn', () => {
    expect(lightOn({ x: 100, y: -300, width: 44, height: 44 }, PHONE)).toBeNull();
    expect(lightOn({ x: 100, y: 900, width: 44, height: 44 }, PHONE)).toBeNull();
    expect(lightOn({ x: 0, y: 0, width: 0, height: 0 }, PHONE)).toBeNull();
  });

  it('puts the bubble where there is more room', () => {
    expect(bubbleSide({ x: 0, y: 760, width: 80, height: 60 }, 844)).toBe('above');
    expect(bubbleSide({ x: 300, y: 10, width: 60, height: 60 }, 844)).toBe('below');
  });
});
