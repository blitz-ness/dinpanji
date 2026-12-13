/**
 * The experimental AI switch only rewords what the app already knows. The
 * prompt gives the phone's model the facts in plain sentences and asks for
 * one kind line; the answer is checked before it is shown, and anything odd
 * falls back to the app's own words.
 */
export interface SlipFacts {
  name: string;
  /** The reasons as the app would say them. */
  reasons: string[];
  /** The tiny version, if the habit has one. */
  tiny: string;
}

export const MAX_AI_CHARS = 220;

export function slipPrompt(facts: SlipFacts): string {
  const lines = [
    'You write one short, warm sentence for a habit tracker app, speaking to its user.',
    `Habit: "${facts.name}".`,
    'It may be harder to do today.',
    facts.reasons.length > 0 ? `Why: ${facts.reasons.join(' ')}` : '',
    facts.tiny ? `Its tiny version, which counts as done: "${facts.tiny}".` : 'A small version still counts today.',
    'Encourage them gently to do the small version. Use only these facts. No numbers, no medical advice, no emoji, no quotes, at most 25 words.',
  ];
  return lines.filter(Boolean).join('\n');
}

/** The model's answer, tidied, or null when it should not be shown. */
export function cleanAiText(text: string | null | undefined): string | null {
  if (!text) return null;
  const first = text
    .replace(/\*\*|__|`/g, '')
    .trim()
    .split(/\n+/)[0]!
    .trim()
    .replace(/^["“']+|["”']+$/g, '')
    .trim();
  if (first.length < 8 || first.length > MAX_AI_CHARS) return null;
  if (/https?:|www\.|@/i.test(first)) return null;
  return first;
}
