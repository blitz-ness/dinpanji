import { describe, expect, it } from 'vitest';

import { drawingFor } from '@/ui/icons/emblems';

import { AVATARS, googlePhotoUrl, shownAvatar } from './avatar';

const none = { choice: null, photo: null, google: null };

describe('the avatar shown', () => {
  it('starts as a drawing, and as the Google photo once there is one', () => {
    expect(shownAvatar(none)).toEqual({ kind: 'drawing', emoji: AVATARS[0] });
    expect(shownAvatar({ ...none, google: 'g' })).toEqual({ kind: 'image', ref: 'g' });
  });

  it('keeps what the person chose over the Google photo', () => {
    expect(shownAvatar({ choice: '🐱', photo: 'p', google: 'g' })).toEqual({ kind: 'drawing', emoji: '🐱' });
    expect(shownAvatar({ choice: 'photo', photo: 'p', google: 'g' })).toEqual({ kind: 'image', ref: 'p' });
    expect(shownAvatar({ choice: 'google', photo: 'p', google: 'g' })).toEqual({ kind: 'image', ref: 'g' });
  });

  it('falls back when the chosen photo is gone or the choice is unknown', () => {
    expect(shownAvatar({ choice: 'photo', photo: null, google: null })).toEqual({ kind: 'drawing', emoji: AVATARS[0] });
    expect(shownAvatar({ choice: 'google', photo: 'p', google: null })).toEqual({ kind: 'drawing', emoji: AVATARS[0] });
    expect(shownAvatar({ ...none, choice: 'x' })).toEqual({ kind: 'drawing', emoji: AVATARS[0] });
  });

  it('offers only avatars the app can draw', () => {
    expect(AVATARS.filter((a) => !drawingFor(a))).toEqual([]);
  });
});

describe("Google's photo address", () => {
  it('asks for a sharper one and refuses other sites', () => {
    expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/abc=s96-c')).toBe('https://lh3.googleusercontent.com/a/abc=s256-c');
    expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/abc')).toBe('https://lh3.googleusercontent.com/a/abc');
    expect(googlePhotoUrl('https://example.com/googleusercontent.com/a')).toBeNull();
    expect(googlePhotoUrl('http://lh3.googleusercontent.com/a')).toBeNull();
    expect(googlePhotoUrl(undefined)).toBeNull();
  });
});
