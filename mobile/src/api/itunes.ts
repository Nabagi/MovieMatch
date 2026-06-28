import type { Movie } from '../types';

// In React Native there is no CORS, so we can hit the iTunes Search API with a
// plain fetch (the web app had to use JSONP). Same relevance-ranking logic as
// the original fetchPreview().
const cache: Record<number, string | null> = {};

export async function fetchPreview(movie: Movie): Promise<string | null> {
  if (cache[movie.id] !== undefined) return cache[movie.id];

  const queries = [
    `${movie.title} ${movie.year} original motion picture soundtrack`,
    `${movie.title} ${movie.year} score`,
    `${movie.title} original motion picture soundtrack`,
    `${movie.title} original score`,
    `${movie.title} theme`,
  ];

  for (const q of queries) {
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
        q,
      )}&media=music&entity=song&limit=10`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
      if (!res.ok) continue;
      const data = await res.json();

      const titleWords = movie.title
        .toLowerCase()
        .split(' ')
        .filter((w) => w.length > 2);
      const results = (data.results || []).filter((r: any) => r.previewUrl);
      const relevant = results.filter((r: any) => {
        const col = (r.collectionName || '').toLowerCase();
        const track = (r.trackName || '').toLowerCase();
        return titleWords.some((w) => col.includes(w) || track.includes(w));
      });
      const pool = relevant.length ? relevant : results;
      const best =
        pool.find(
          (r: any) =>
            (r.collectionName || '').toLowerCase().includes('soundtrack') ||
            (r.collectionName || '').toLowerCase().includes('score') ||
            (r.collectionName || '').toLowerCase().includes('original'),
        ) ||
        pool.find(
          (r: any) =>
            (r.trackName || '').toLowerCase().includes('theme') ||
            (r.trackName || '').toLowerCase().includes('main title'),
        ) ||
        pool[0];

      const preview = best?.previewUrl || null;
      if (preview) {
        cache[movie.id] = preview;
        return preview;
      }
    } catch {
      // try next query
    }
  }

  cache[movie.id] = null;
  return null;
}

export function hasPreviewCached(id: number): boolean {
  return cache[id] !== undefined;
}
