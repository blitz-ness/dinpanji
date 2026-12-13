import { describe, expect, it } from 'vitest';
import { cleanAiText, slipPrompt } from './aiWording';

describe('AI wording', () => {
  it('puts only the facts in the prompt', () => {
    const p = slipPrompt({ name: 'Read', reasons: ['It slipped yesterday.'], tiny: 'Read one page' });
    expect(p).toContain('"Read"');
    expect(p).toContain('It slipped yesterday.');
    expect(p).toContain('"Read one page"');
  });

  it('keeps one tidy line', () => {
    expect(cleanAiText('"**Just one page** of reading still counts today."\n\nMore text')).toBe(
      'Just one page of reading still counts today.',
    );
  });

  it('drops empty, long or linked answers', () => {
    expect(cleanAiText(null)).toBeNull();
    expect(cleanAiText('Ok')).toBeNull();
    expect(cleanAiText('x'.repeat(300))).toBeNull();
    expect(cleanAiText('See https://example.com for tips on reading today.')).toBeNull();
  });
});
