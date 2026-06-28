import { TMDB_PROXY, IMG_BASE, BACKDROP_BASE, GENRE_EMOJI } from '../constants';
import type { Movie } from '../types';

// Mirrors the web app's tmdb() — hits the same serverless proxy.
export async function tmdb(path: string): Promise<any> {
  const r = await fetch(`${TMDB_PROXY}?path=${encodeURIComponent(path)}`);
  if (!r.ok) throw new Error('TMDB ' + r.status);
  return r.json();
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

interface FetchOpts {
  genre: number;
  count: number;
  hidden: Set<string>;
}

// Ported from fetchMovies(): /discover for genre filtering, popular lists for "All".
export async function fetchMovies({ genre, count, hidden }: FetchOpts): Promise<Movie[]> {
  const genreParam = genre ? `&with_genres=${genre}` : '';
  const pages = [1, 2, 3, 4, 5, 6];
  const requests: Promise<any>[] = [];

  if (genre) {
    pages.forEach((p) =>
      requests.push(
        tmdb(`/discover/movie?sort_by=popularity.desc&page=${p}${genreParam}&vote_count.gte=100`),
      ),
    );
    pages.forEach((p) =>
      requests.push(
        tmdb(`/discover/movie?sort_by=vote_average.desc&page=${p}${genreParam}&vote_count.gte=200`),
      ),
    );
  } else {
    (['popular', 'top_rated', 'now_playing'] as const).forEach((e) =>
      [1, 2, 3].forEach((p) => requests.push(tmdb(`/movie/${e}?page=${p}`))),
    );
  }

  const results = await Promise.all(requests.map((r) => r.catch(() => ({ results: [] }))));
  const seen = new Set<number>();
  const all: Movie[] = [];

  results.forEach((res) => {
    (res.results || []).forEach((m: any) => {
      const hasGenre = genre ? (m.genre_ids || []).includes(genre) : true;
      if (
        !hidden.has(String(m.id)) &&
        !seen.has(m.id) &&
        m.poster_path &&
        m.overview &&
        hasGenre
      ) {
        seen.add(m.id);
        all.push({
          id: m.id,
          title: m.title,
          year: m.release_date ? m.release_date.slice(0, 4) : '—',
          genre: m.genre_ids?.[0] || 0,
          genres: m.genre_ids || [],
          emoji: GENRE_EMOJI[m.genre_ids?.[0]] || '🎬',
          poster: IMG_BASE + m.poster_path,
          desc: m.overview ? m.overview.slice(0, 120).trimEnd() + '…' : '',
          rating: m.vote_average ? m.vote_average.toFixed(1) : '—',
        });
      }
    });
  });

  return shuffle(all).slice(0, count);
}

// Backdrop slideshow images for a movie (ported from prefetchBackdrops()).
// Cached at module level so each movie is fetched once and the next card can be
// prefetched (mirrors the web app's backdropCache).
const backdropCache: Record<number, string[] | null> = {};

export async function fetchBackdrops(movieId: number): Promise<string[] | null> {
  if (backdropCache[movieId] !== undefined) return backdropCache[movieId];
  try {
    const data = await tmdb(`/movie/${movieId}/images`);
    const backdrops = (data.backdrops || [])
      .slice(0, 6)
      .map((b: any) => `${BACKDROP_BASE}${b.file_path}`);
    backdropCache[movieId] = backdrops.length ? backdrops : null;
  } catch {
    backdropCache[movieId] = null;
  }
  return backdropCache[movieId];
}

// Lookup a single movie for the "already watched" dashboard.
export async function fetchMovieInfo(id: string): Promise<Movie> {
  try {
    const m = await tmdb(`/movie/${encodeURIComponent(id)}`);
    return {
      id: m.id || Number(id),
      title: m.title || `Movie ${id}`,
      year: m.release_date ? m.release_date.slice(0, 4) : '—',
      rating: m.vote_average ? Number(m.vote_average).toFixed(1) : '—',
      poster: m.poster_path ? IMG_BASE + m.poster_path : '',
      desc: m.overview ? m.overview.slice(0, 120).trimEnd() + '…' : '',
      genre: m.genres?.[0]?.id || 0,
      genres: (m.genres || []).map((g: any) => g.id),
      emoji: '🎬',
    };
  } catch {
    return {
      id: Number(id),
      title: `Movie ${id}`,
      year: '—',
      rating: '—',
      poster: '',
      desc: '',
      genre: 0,
      genres: [],
      emoji: '🎬',
    };
  }
}

export { shuffle };
