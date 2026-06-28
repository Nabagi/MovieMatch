// ── TMDB / images ───────────────────────────────────────────
// We reuse the SAME serverless proxy the web app uses, so the TMDB token stays
// server-side. The mobile app talks to it over an absolute URL.
export const TMDB_PROXY = 'https://movie-match-three-mauve.vercel.app/api/tmdb';
export const IMG_BASE = 'https://image.tmdb.org/t/p/w500';
export const BACKDROP_BASE = 'https://image.tmdb.org/t/p/w780';

// Deep-link scheme (see app.json "scheme"). Used for room invites.
export const APP_SCHEME = 'moviematch';

export const GENRE_EMOJI: Record<number, string> = {
  28: '⚔️', 12: '🌍', 16: '✨', 35: '😂', 80: '🔫', 99: '🎥', 18: '🎭',
  10751: '👨‍👩‍👧', 14: '🧙', 36: '📜', 27: '👻', 10402: '🎵', 9648: '🔍',
  10749: '💕', 878: '🚀', 10770: '📺', 53: '😱', 10752: '🪖', 37: '🤠',
};

export const GENRE_NAMES: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  53: 'Thriller', 10752: 'War', 37: 'Western', 10770: 'TV Movie',
};

export const GENRE_BG: Record<number, string> = {
  28: '#1a0500', 12: '#001a0a', 16: '#00001a', 35: '#1a1500', 80: '#1a0000',
  18: '#0a0a1a', 27: '#0d0010', 10749: '#1a000f', 878: '#000d1a', 53: '#0d0a00',
  14: '#001208', 9648: '#0a000a', 10751: '#0a0a00',
};

// Genre picker shown on the Create-room / Local-settings screens.
export const GENRE_OPTIONS: { id: number; label: string }[] = [
  { id: 0, label: '🎬 All' },
  { id: 28, label: '⚔️ Action' },
  { id: 35, label: '😂 Comedy' },
  { id: 27, label: '👻 Horror' },
  { id: 18, label: '🎭 Drama' },
  { id: 878, label: '🚀 Sci-Fi' },
  { id: 10749, label: '💕 Romance' },
  { id: 14, label: '🧙 Fantasy' },
  { id: 53, label: '😱 Thriller' },
  { id: 16, label: '✨ Animation' },
];

export const PLAYER_OPTIONS = [2, 3, 4, 5, 6, 7, 8];
export const COUNT_OPTIONS = [10, 20, 30, 40, 50];
export const LOCAL_COUNT_OPTIONS = [10, 20, 30];
