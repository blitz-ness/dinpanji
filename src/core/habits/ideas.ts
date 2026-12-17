/** Tiny Habits' focus map: place each idea by how much it would help and how easy it is, then start with the best. */
export type Level = 1 | 2 | 3;

export interface PlacedIdea {
  name: string;
  help: Level;
  ease: Level;
}

/** The idea that both helps and is easy. Between equals the easier one, as starting matters most. */
export function bestIdea(placed: readonly PlacedIdea[]): PlacedIdea | null {
  return placed.reduce<PlacedIdea | null>((best, idea) => {
    if (!best) return idea;
    const gain = idea.help * idea.ease - best.help * best.ease;
    return gain > 0 || (gain === 0 && idea.ease > best.ease) ? idea : best;
  }, null);
}
