/**
 * The learning code, loaded on demand. It is the heaviest part of the
 * profile, and both the profile screen and the daily keeper use it; loading
 * it with import() keeps it in a chunk of its own on the web, out of every
 * page's first load.
 */
import { useEffect, useState } from 'react';

type LearnModule = typeof import('@/core/persona/learn');

let loading: Promise<LearnModule> | null = null;

export function loadLearning(): Promise<LearnModule> {
  loading ??= import('@/core/persona/learn');
  return loading;
}

export function useLearning(): LearnModule | null {
  const [mod, setMod] = useState<LearnModule | null>(null);
  useEffect(() => {
    let live = true;
    void loadLearning().then((m) => {
      if (live) setMod(m);
    });
    return () => {
      live = false;
    };
  }, []);
  return mod;
}
