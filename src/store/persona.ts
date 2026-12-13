/**
 * The person's profile in the store: one synced value holding JSON. Kept
 * apart from the main store files so only what uses it loads it.
 */
import type { MergeableStore, Store } from 'tinybase';
import { useValue } from 'tinybase/ui-react';
import { useMemo } from 'react';

import { normalisePersona, parsePersona, type Persona } from '@/core/persona/persona';

import { VALUES } from './rows';

type AnyStore = Store | MergeableStore;

/** The saved profile, or null before the person has answered the questions. */
export function usePersona(): Persona | null {
  const raw = useValue(VALUES.persona);
  return useMemo(() => parsePersona(raw), [raw]);
}

export function readPersona(store: AnyStore): Persona | null {
  return parsePersona(store.getValue(VALUES.persona));
}

export function setPersona(store: AnyStore, persona: Persona): void {
  const clean = normalisePersona(persona);
  if (clean) store.setValue(VALUES.persona, JSON.stringify(clean));
}

/** Changes part of the saved profile; does nothing before there is one. */
export function updatePersona(store: AnyStore, change: (p: Persona) => Partial<Persona>): void {
  const current = readPersona(store);
  if (current) setPersona(store, { ...current, ...change(current) });
}

/** Says an insight isn't right, or takes that back. */
export function setInsightIgnored(store: AnyStore, id: string, ignored: boolean): void {
  updatePersona(store, (p) => ({ ignored: ignored ? [...new Set([...p.ignored, id])] : p.ignored.filter((x) => x !== id) }));
}
