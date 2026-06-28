export type Vote = true | false | 'maybe';

export type MatchKind = 'perfect' | 'maybe';

export interface Movie {
  id: number;
  title: string;
  year: string;
  genre: number;
  genres: number[];
  emoji: string;
  poster: string;
  desc: string;
  rating: string;
  matchKind?: MatchKind;
}

export interface PlayerData {
  name: string;
  joined: number;
  done?: boolean;
  finished?: number;
  host?: boolean;
  left?: boolean;
}

export interface RoomData {
  hostName?: string;
  created?: number;
  started?: number;
  status?: 'waiting' | 'playing';
  maxPlayers?: number;
  settings?: { genre: number; count: number; players: number };
  movies?: Movie[];
  players?: Record<string, PlayerData>;
  votes?: Record<string, Record<string, Vote>>;
  rankings?: Record<string, Record<string, number>>;
  modeChoices?: Record<string, 'rank' | 'random'>;
  finalMode?: 'rank' | 'random';
  winner?: { movie: Movie; banner: string; sub: string; created?: number };
}

export interface AuthUserLite {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export type ScreenName =
  | 'landing'
  | 'waiting'
  | 'swipe'
  | 'doneWait'
  | 'match'
  | 'rank'
  | 'rankWait'
  | 'winner'
  | 'handoff';

export type LandingStep =
  | 'home'
  | 'auth'
  | 'watched'
  | 'create'
  | 'local'
  | 'localNames'
  | 'localSettings'
  | 'join';
