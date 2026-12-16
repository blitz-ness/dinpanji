/** Book titles suggested while typing, from Open Library's public search: no key, no account. */
import { cleanAuthor, cleanTitle, type Book } from './reading';

export const MIN_SEARCH = 3;
const MAX_HITS = 5;

export interface BookHit {
  title: string;
  author: string;
}

/** The search address for what was typed so far, or null when that's too little to search with. Only the typed words go in it. */
export function bookSearchUrl(typed: string): string | null {
  // These mean something to the search engine, so a title holding them would break the query.
  const words = cleanTitle(typed.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' '));
  if (words.length < MIN_SEARCH) return null;
  // The last word is probably unfinished.
  const params = new URLSearchParams({ q: `${words}*`, fields: 'title,author_name', limit: String(2 * MAX_HITS) });
  return `https://openlibrary.org/search.json?${params}`;
}

/** Reads the answer, leaving out anything malformed and repeats of the same book. */
export function parseBookHits(json: unknown): BookHit[] {
  const docs = (json as { docs?: unknown } | null)?.docs;
  if (!Array.isArray(docs)) return [];
  return distinct(
    docs.map((doc: { title?: unknown; author_name?: unknown } | null) => ({
      title: typeof doc?.title === 'string' ? cleanTitle(doc.title) : '',
      author: Array.isArray(doc?.author_name) && typeof doc.author_name[0] === 'string' ? cleanAuthor(doc.author_name[0]) : '',
    })),
  ).slice(0, MAX_HITS);
}

/** The person's own books that hold what was typed, so a known book isn't added twice. */
export function ownHits(books: readonly Book[], typed: string): BookHit[] {
  const text = cleanTitle(typed).toLowerCase();
  if (!text) return [];
  return books.filter((b) => b.title.toLowerCase().includes(text)).map(({ title, author }) => ({ title, author }));
}

/** Own books first, then the found ones, without repeats. */
export function mergeHits(own: readonly BookHit[], found: readonly BookHit[]): BookHit[] {
  return distinct([...own, ...found]).slice(0, MAX_HITS);
}

function distinct(hits: readonly BookHit[]): BookHit[] {
  const seen = new Set<string>();
  return hits.filter((h) => {
    const key = `${h.title}|${h.author}`.toLowerCase();
    if (!h.title || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The book already kept under this title, whatever its capitals. */
export function bookNamed(books: readonly Book[], title: string): Book | undefined {
  const key = cleanTitle(title).toLowerCase();
  return key ? books.find((b) => b.title.toLowerCase() === key) : undefined;
}
