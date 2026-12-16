import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import { decodeEnvelope, deviceOfFile, encodeEnvelope, fileNameFor, SyncFormatError } from './format';

describe('file names', () => {
  it('round-trips a device id', () => {
    expect(deviceOfFile(fileNameFor('abc_123-x'))).toBe('abc_123-x');
  });

  it('ignores files that are not device files', () => {
    expect(deviceOfFile('notes.json')).toBeNull();
    expect(deviceOfFile('dinpanji-device-.json')).toBeNull();
    expect(deviceOfFile('dinpanji-device-a/b.json')).toBeNull();
    expect(deviceOfFile('dinpanji-device-abc.txt')).toBeNull();
  });
});

describe('envelopes', () => {
  it('round-trips store content', () => {
    const store = createMergeableStore('d1');
    store.setCell('habits', 'h1', 'name', 'Read');
    const { device, content } = decodeEnvelope(encodeEnvelope('d1', store.getMergeableContent(), 5));
    expect(device).toBe('d1');
    const copy = createMergeableStore('d2').applyMergeableChanges(content);
    expect(copy.getCell('habits', 'h1', 'name')).toBe('Read');
  });

  it('keeps deletions as deletions', () => {
    const store = createMergeableStore('d1');
    store.setCell('habits', 'h1', 'name', 'Read');
    store.delRow('habits', 'h1');
    store.setValue('petName', null as unknown as string);
    store.delValue('petName');
    const { content } = decodeEnvelope(encodeEnvelope('d1', store.getMergeableContent(), 5));
    const copy = createMergeableStore('d2').applyMergeableChanges(content);
    expect(copy.getContent()).toEqual([{}, {}]);
  });

  it.each([
    ['not json', '{'],
    ['not an object', '3'],
    ['foreign', JSON.stringify({ format: 'other' })],
    ['newer', JSON.stringify({ format: 'dinpanji-sync', version: 99, device: 'd', content: [] })],
    ['no device', JSON.stringify({ format: 'dinpanji-sync', version: 1, content: [] })],
    ['bad content', JSON.stringify({ format: 'dinpanji-sync', version: 1, device: 'd', content: [1, 2] })],
    [
      'bad tables',
      JSON.stringify({
        format: 'dinpanji-sync',
        version: 1,
        device: 'd',
        content: [
          [null, 'x'],
          [{}, 'y'],
        ],
      }),
    ],
  ])('rejects a %s file', (_label, text) => {
    expect(() => decodeEnvelope(text)).toThrow(SyncFormatError);
  });
});
