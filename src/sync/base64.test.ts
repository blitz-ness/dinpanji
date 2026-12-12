import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { fromBase64, toBase64, utf8Decode, utf8Encode } from './base64';

describe('base64', () => {
  it('matches the standard encoding', () => {
    const enc = (text: string) => toBase64(new TextEncoder().encode(text));
    expect([enc('Man'), enc('Ma'), enc('M'), enc('')]).toEqual(['TWFu', 'TWE=', 'TQ==', '']);
    expect(enc('দি')).toBe('4Kam4Ka/');
  });

  it('round-trips any bytes', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 100 }), (bytes) => {
        expect([...fromBase64(toBase64(bytes))]).toEqual([...bytes]);
      }),
    );
  });

  it('rejects text that is not base64', () => {
    expect(() => fromBase64('ab$d')).toThrow('not base64');
    expect(() => fromBase64('abcde')).toThrow('not base64');
  });
});

describe('utf-8', () => {
  it('matches TextEncoder and round-trips any text', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary' }), (text) => {
        const bytes = utf8Encode(text);
        expect([...bytes]).toEqual([...new TextEncoder().encode(text)]);
        expect(utf8Decode(bytes)).toBe(new TextDecoder().decode(bytes));
      }),
    );
    expect(utf8Decode(utf8Encode('দিনপঞ্জি 🌱'))).toBe('দিনপঞ্জি 🌱');
    expect(utf8Encode('\ud800x')).toEqual(new TextEncoder().encode('\ud800x'));
    // A cut-off sequence still decodes to something rather than throwing.
    expect(() => utf8Decode(Uint8Array.of(0xc3, 0xe0, 0xf0))).not.toThrow();
  });
});
