import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ref as dbRef,
  get as dbGet,
  set as dbSet,
  update as dbUpdate,
  remove as dbRemove,
  onValue,
  runTransaction,
  type Unsubscribe,
} from 'firebase/database';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { getFirebase } from './firebase';
import { fetchMovies } from './api/tmdb';
import * as audio from './audio';
import type {
  Movie,
  Vote,
  RoomData,
  PlayerData,
  AuthUserLite,
  ScreenName,
  LandingStep,
} from './types';

// ── module-level (non-reactive) refs ─────────────────────────
let roomPath = '';
let roomUnsub: Unsubscribe | null = null;
let donePoll: ReturnType<typeof setInterval> | null = null;
let hiddenLoadedFor = '';

function roomRef() {
  if (!roomPath) return null;
  const { db } = getFirebase();
  return dbRef(db, roomPath);
}
function childRef(sub: string) {
  if (!roomPath) return null;
  const { db } = getFirebase();
  return dbRef(db, `${roomPath}/${sub}`);
}

// ── pure helpers (ported) ────────────────────────────────────
function genCode(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 5 }, () => c[Math.floor(Math.random() * c.length)]).join('');
}

export function getActivePlayerIds(room: RoomData | null | undefined): string[] {
  const players = room?.players || {};
  return Object.keys(players)
    .filter((id) => players[id] && !players[id].left)
    .sort((a, b) => {
      const order = (id: string) =>
        id === 'host' ? 1 : parseInt(String(id).replace(/\D/g, ''), 10) || 99;
      return order(a) - order(b);
    });
}

export function getPlayerName(room: RoomData | null | undefined, id: string): string {
  return (
    room?.players?.[id]?.name ||
    (id === 'host' ? 'Host' : `Player ${String(id).replace(/\D/g, '') || ''}`.trim())
  );
}

export function getMaxPlayers(room: RoomData | null | undefined): number {
  return Math.max(2, Math.min(8, room?.maxPlayers || room?.settings?.players || 2));
}

function voteCountFor(room: RoomData | null | undefined, playerId: string): number {
  const votes = room?.votes?.[playerId];
  return votes ? Object.keys(votes).length : 0;
}

export function playerFinished(room: RoomData, playerId: string, fallbackMovies = 0): boolean {
  const doneFlag = room?.players?.[playerId]?.done === true;
  const voteCount = voteCountFor(room, playerId);
  const movieCount = room?.movies?.length || fallbackMovies || 0;
  return doneFlag || (movieCount > 0 && voteCount >= movieCount);
}

function roomHasAllDone(room: RoomData | null, fallbackMovies = 0): boolean {
  if (!room) return false;
  const ids = getActivePlayerIds(room);
  return ids.length >= 2 && ids.every((id) => playerFinished(room, id, fallbackMovies));
}

function deterministicChoice(code: string, a: 'rank', b: 'random'): 'rank' | 'random' {
  const sum = [...code].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return sum % 2 === 0 ? a : b;
}

function finalModeFromChoices(room: RoomData, code: string): 'rank' | 'random' | null {
  const ids = getActivePlayerIds(room);
  const choices = room?.modeChoices || {};
  if (ids.length < 2 || !ids.every((id) => choices[id])) return null;
  let rank = 0;
  let random = 0;
  ids.forEach((id) => {
    if (choices[id] === 'rank') rank++;
    else if (choices[id] === 'random') random++;
  });
  if (rank === random) return deterministicChoice(code, 'rank', 'random');
  return rank > random ? 'rank' : 'random';
}

function deterministicIndex(code: string, matched: Movie[]): number {
  const max = matched.length;
  if (!max) return 0;
  const seed = `${code}:${matched.map((m) => m.id).join(',')}`;
  let n = 0;
  for (const ch of seed) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n % max;
}

// ── store shape ──────────────────────────────────────────────
interface GameState {
  screen: ScreenName;
  landingStep: LandingStep;
  prefillJoinCode: string;

  cfg: { count: number; genre: number; players: number };
  localCfg: { genre: number; count: number };

  // game (mirrors web `S`)
  myName: string;
  roomCode: string;
  isHost: boolean;
  online: boolean;
  playerId: string;
  partnerId: string;
  movies: Movie[];
  idx: number;
  myVotes: Record<string, Vote>;
  partnerVotes: Record<string, Vote> | null;
  allVotes: Record<string, Record<string, Vote>> | null;
  phase: 'idle' | 'waiting' | 'swiping' | 'done' | 'matching' | 'ranking';
  matchesShown: boolean;
  winnerShown: boolean;
  lastRoomData: RoomData | null;

  // auth
  authUser: AuthUserLite | null;
  authReady: boolean;

  // hidden / already watched
  hiddenIds: string[];

  // local pass-and-play
  localGame: { active: boolean; players: string[]; votes: Record<string, Vote>[]; currentTurn: number };

  // match / rank
  matchedMovies: Movie[];
  myRanking: Movie[];
  partnerRanking: Record<string, number> | null;
  modeStarted: boolean;
  myModeChoice: 'rank' | 'random' | null;

  // match-screen presentation
  matchBanner: string;
  matchSub: string;
  showModeButtons: boolean;
  modeWaiting: boolean;

  // winner / rank presentation
  winnerMovie: Movie | null;
  winnerBanner: string;
  winnerSub: string;
  rankTitle: string;
  rankSub: string;

  // handoff (local)
  handoffTitle: string;
  handoffSub: string;
  handoffBtn: string;
  handoffAction: 'continue' | 'rankP2';
  handoffRankName: string;

  // ui
  toastMsg: string | null;
  toastToken: number;
  loadingText: string | null;
  muted: boolean;
  musicBar: boolean;
  joinError: string | null;

  // local (>2 players) group-result rendering
  _localGroupScores: Record<string, number>;
  _localGroupTotal: number;

  // actions
  setScreen: (s: ScreenName) => void;
  setStep: (s: LandingStep) => void;
  setCfg: (patch: Partial<GameState['cfg']>) => void;
  setLocalCfg: (patch: Partial<GameState['localCfg']>) => void;
  toast: (msg: string) => void;
  setMusicBar: (v: boolean) => void;
  toggleMute: () => void;

  initAuth: () => void;
  accountName: () => string;
  submitAuth: (mode: 'login' | 'signup', name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;

  ensureHiddenLoaded: (force?: boolean) => Promise<void>;
  saveHiddenMovie: (movie: Movie) => Promise<void>;
  removeHiddenMovie: (id: string) => Promise<void>;
  clearHiddenMovies: () => Promise<void>;

  applyRoomLink: (code: string) => void;
  createRoom: (name: string) => Promise<void>;
  joinRoom: (name: string, code: string) => Promise<void>;
  startOnlineGame: () => Promise<void>;

  setupSwipe: () => void;
  recordVote: (id: number, vote: Vote) => void;
  finishSwiping: () => void;

  showMatches: () => void;
  chooseMode: (mode: 'rank' | 'random') => void;
  startRanking: (playerName?: string) => void;
  moveRank: (idx: number, dir: -1 | 1) => void;
  submitRanking: () => void;

  // local game
  selectPlayerCount: (count: number) => void;
  startLocalGame: (names: string[]) => Promise<void>;
  continueLocalGame: () => void;

  playAgain: () => void;
}

function hiddenOwnerKey(authUser: AuthUserLite | null): string {
  return authUser?.uid ? `uid:${authUser.uid}` : 'guest';
}
function hiddenStorageKey(owner: string): string {
  return `moviematch_hiddenMovies_${owner}`;
}

export const useStore = create<GameState>((set, get) => {
  // internal helpers that need set/get -----------------------------------
  function stopRoomListener() {
    if (roomUnsub) {
      try {
        roomUnsub();
      } catch {}
      roomUnsub = null;
    }
    if (donePoll) {
      clearInterval(donePoll);
      donePoll = null;
    }
  }

  function startRoomListener() {
    const r = roomRef();
    if (!r) return;
    stopRoomListener();
    roomUnsub = onValue(r, (snap) => onRoomUpdate(snap.val()));
  }

  function partnerIdFor(id: string): string {
    const ids = getActivePlayerIds(get().lastRoomData);
    return ids.find((pid) => pid !== id) || '';
  }

  function onRoomUpdate(room: RoomData | null) {
    const st = get();
    if (!st.online) return;
    if (!room) {
      if (st.phase !== 'idle') get().toast('Room closed. Start a new one.');
      return;
    }

    const patch: Partial<GameState> = { lastRoomData: room };
    if (room.movies && room.movies.length) patch.movies = room.movies;
    set(patch);

    set({ partnerId: partnerIdFor(st.playerId) });

    if (room.status === 'playing' && get().phase === 'waiting') {
      get().setupSwipe();
    }

    if (roomHasAllDone(room, get().movies.length) && !get().matchesShown) {
      const myId = get().playerId;
      const allVotes = room.votes || {};
      const otherId = partnerIdFor(myId);
      set({
        myVotes: allVotes[myId] || get().myVotes,
        allVotes,
        partnerVotes: otherId ? allVotes[otherId] || {} : {},
      });
      get().showMatches();
    }

    const code = get().roomCode;
    const finalMode = finalModeFromChoices(room, code);
    if (finalMode && !room.finalMode) {
      const fr = childRef('finalMode');
      if (fr) runTransaction(fr, (cur) => cur || finalMode).catch(() => {});
    }

    if (room.finalMode && get().phase === 'matching' && !get().modeStarted) {
      launchMode(room.finalMode);
    }

    const ids = getActivePlayerIds(room);
    const rankings = room.rankings || {};
    if (ids.length >= 2 && ids.every((id) => rankings[id]) && !get().winnerShown) {
      computeWinner();
    }

    if (room.winner && !get().winnerShown) {
      showWinnerMovie(room.winner.movie, room.winner.banner, room.winner.sub);
    }
  }

  function startDoneWaitFallback() {
    if (donePoll) clearInterval(donePoll);
    const tick = () => checkCompletedRoomNow();
    tick();
    setTimeout(tick, 500);
    setTimeout(tick, 1200);
    setTimeout(tick, 2500);
    donePoll = setInterval(() => {
      if (get().phase === 'done' && !get().matchesShown) checkCompletedRoomNow();
      else if (donePoll) {
        clearInterval(donePoll);
        donePoll = null;
      }
    }, 1000);
  }

  async function checkCompletedRoomNow(): Promise<boolean> {
    const r = roomRef();
    if (!r || get().matchesShown) return false;
    try {
      const snap = await dbGet(r);
      const room: RoomData | null = snap.val();
      set({ lastRoomData: room });
      if (room?.movies?.length) set({ movies: room.movies });
      if (roomHasAllDone(room, get().movies.length)) {
        const myId = get().playerId;
        const allVotes = room!.votes || {};
        const otherId = partnerIdFor(myId);
        set({
          myVotes: allVotes[myId] || get().myVotes,
          allVotes,
          partnerVotes: otherId ? allVotes[otherId] || {} : {},
        });
        get().showMatches();
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function launchMode(mode: 'rank' | 'random') {
    if (get().modeStarted) return;
    set({ modeStarted: true });
    get().toast(mode === 'rank' ? '🏆 Ranking round!' : '🎲 Picking randomly!');
    setTimeout(() => {
      if (mode === 'rank') get().startRanking();
      else pickRandom();
    }, 800);
  }

  function pickRandom() {
    const matched = get().matchedMovies;
    const pick = matched[deterministicIndex(get().roomCode, matched)];
    if (get().online) {
      const wr = childRef('winner');
      if (wr)
        runTransaction(
          wr,
          (cur) => cur || { movie: pick, banner: '🎲 RANDOM\nPICK!', sub: 'The dice have spoken', created: Date.now() },
        ).catch(() => {});
    }
    showWinnerMovie(pick, '🎲 RANDOM\nPICK!', 'The dice have spoken');
  }

  function computeWinner() {
    const matched = get().matchedMovies;
    const scores: Record<string, number> = {};
    if (get().online) {
      const room = get().lastRoomData || {};
      const ids = getActivePlayerIds(room);
      const rankings = room.rankings || {};
      matched.forEach((m) => {
        scores[m.id] = ids.reduce((sum, id) => sum + (rankings[id]?.[m.id] ?? 99), 0);
      });
    } else {
      const myRanks = rankMapFromList(get().myRanking);
      const otherRanks = get().partnerRanking || {};
      matched.forEach((m) => {
        scores[m.id] = (myRanks[m.id] ?? 99) + (otherRanks[m.id] ?? 99);
      });
    }
    const winner = matched.reduce((best, m) => (scores[m.id] < scores[best.id] ? m : best));
    if (get().online) {
      const wr = childRef('winner');
      if (wr)
        runTransaction(
          wr,
          (cur) => cur || { movie: winner, banner: '🏆 YOUR|PICK!', sub: 'Best combined ranking', created: Date.now() },
        ).catch(() => {});
    }
    showWinnerMovie(winner, '🏆 YOUR|PICK!', 'Best combined ranking');
  }

  function showWinnerMovie(m: Movie, banner: string, sub: string) {
    if (!m) return;
    set({ winnerShown: true, winnerMovie: m, winnerBanner: banner, winnerSub: sub, screen: 'winner' });
  }

  function rankMapFromList(list: Movie[]): Record<string, number> {
    const ranks: Record<string, number> = {};
    list.forEach((m, i) => (ranks[m.id] = i));
    return ranks;
  }

  async function createUniqueRoom(roomData: RoomData): Promise<string> {
    const { db } = getFirebase();
    for (let i = 0; i < 8; i++) {
      const code = genCode();
      const ref = dbRef(db, `rooms/${code}`);
      const result = await runTransaction(ref, (current) => (current === null ? roomData : undefined));
      if (result.committed) return code;
    }
    throw new Error('Could not create unique room code');
  }

  // hidden movies ---------------------------------------------------------
  function loadHiddenFromLocal(owner: string): Promise<Set<string>> {
    return AsyncStorage.getItem(hiddenStorageKey(owner))
      .then((raw) => {
        const arr = raw ? JSON.parse(raw) : [];
        return new Set<string>((Array.isArray(arr) ? arr : []).map(String));
      })
      .catch(() => new Set<string>());
  }
  function saveHiddenToLocal(owner: string, ids: string[]) {
    AsyncStorage.setItem(hiddenStorageKey(owner), JSON.stringify(ids)).catch(() => {});
  }

  // showMatches ----------------------------------------------------------
  function doShowMatches() {
    if (donePoll) {
      clearInterval(donePoll);
      donePoll = null;
    }
    if (get().matchesShown && get().phase === 'matching') return;

    const online = get().online;
    const room = get().lastRoomData || {};
    const ids = online ? getActivePlayerIds(room) : [];
    const allVotes = online ? get().allVotes || room.votes || {} : null;
    const movies = get().movies;
    const myVotes = get().myVotes;
    const partnerVotes = get().partnerVotes || {};

    const perfect: Movie[] = [];
    const maybe: Movie[] = [];

    movies.forEach((m) => {
      if (online && ids.length >= 2) {
        const votes = ids.map((id) => allVotes?.[id]?.[m.id]);
        const allYes = votes.every((v) => v === true);
        const allPositive = votes.every((v) => v === true || v === 'maybe');
        if (allYes) perfect.push({ ...m, matchKind: 'perfect' });
        else if (allPositive) maybe.push({ ...m, matchKind: 'maybe' });
      } else {
        const mine = myVotes[m.id];
        const theirs = partnerVotes[m.id];
        if (mine === true && theirs === true) perfect.push({ ...m, matchKind: 'perfect' });
        else if ((mine === true || mine === 'maybe') && (theirs === true || theirs === 'maybe'))
          maybe.push({ ...m, matchKind: 'maybe' });
      }
    });

    const matches = [...perfect, ...maybe];
    const groupWord = online && ids.length > 2 ? 'Everyone' : 'You both';
    let banner: string;
    let sub: string;

    if (!matches.length) {
      banner = 'NO\nMATCH 😕';
      sub = online && ids.length > 2 ? 'No movie matched the whole group this time!' : 'No shared yes or maybe picks this time!';
    } else {
      banner = "IT'S A\nMATCH!";
      if (perfect.length && maybe.length)
        sub = `${perfect.length} yes match${perfect.length > 1 ? 'es' : ''} · ${maybe.length} maybe`;
      else if (perfect.length)
        sub = perfect.length === 1 ? `${groupWord} want to watch this` : `${groupWord} said yes to these`;
      else sub = maybe.length === 1 ? 'You have one maybe match' : 'You have maybe matches';
    }

    set({
      phase: 'matching',
      matchesShown: true,
      matchedMovies: matches,
      myRanking: [],
      partnerRanking: null,
      modeStarted: false,
      myModeChoice: null,
      matchBanner: banner,
      matchSub: sub,
      showModeButtons: matches.length > 1,
      modeWaiting: false,
      // Normal / online / 2-player matches are never a >2 group result — clear
      // any group state left over from a previous >2-player local game.
      _localGroupScores: {},
      _localGroupTotal: 0,
      screen: 'match',
    });
  }

  // ----------------------------------------------------------------------
  return {
    screen: 'landing',
    landingStep: 'home',
    prefillJoinCode: '',

    cfg: { count: 10, genre: 0, players: 2 },
    localCfg: { genre: 0, count: 10 },

    myName: '',
    roomCode: '',
    isHost: false,
    online: false,
    playerId: '',
    partnerId: '',
    movies: [],
    idx: 0,
    myVotes: {},
    partnerVotes: null,
    allVotes: null,
    phase: 'idle',
    matchesShown: false,
    winnerShown: false,
    lastRoomData: null,

    authUser: null,
    authReady: false,

    hiddenIds: [],

    localGame: { active: false, players: [], votes: [], currentTurn: 0 },

    matchedMovies: [],
    myRanking: [],
    partnerRanking: null,
    modeStarted: false,
    myModeChoice: null,

    matchBanner: "IT'S A\nMATCH!",
    matchSub: '',
    showModeButtons: false,
    modeWaiting: false,

    winnerMovie: null,
    winnerBanner: '',
    winnerSub: '',
    rankTitle: 'RANK IT',
    rankSub: '',

    handoffTitle: 'Pass the phone!',
    handoffSub: '',
    handoffBtn: "I'm ready 🎬",
    handoffAction: 'continue',
    handoffRankName: '',

    toastMsg: null,
    toastToken: 0,
    loadingText: null,
    muted: false,
    musicBar: false,
    joinError: null,

    _localGroupScores: {},
    _localGroupTotal: 0,

    setScreen: (s) => set({ screen: s }),
    setStep: (s) => set({ landingStep: s, joinError: null }),
    setCfg: (patch) => set((st) => ({ cfg: { ...st.cfg, ...patch } })),
    setLocalCfg: (patch) => set((st) => ({ localCfg: { ...st.localCfg, ...patch } })),
    toast: (msg) => set((st) => ({ toastMsg: msg, toastToken: st.toastToken + 1 })),
    setMusicBar: (v) => set({ musicBar: v }),
    toggleMute: () =>
      set((st) => {
        const m = !st.muted;
        audio.setMuted(m);
        return { muted: m };
      }),

    // ── auth ──
    initAuth: () => {
      const { auth } = getFirebase();
      onAuthStateChanged(auth, (user) => {
        const lite: AuthUserLite | null = user
          ? { uid: user.uid, email: user.email, displayName: user.displayName }
          : null;
        set({ authUser: lite, authReady: true });
        get()
          .ensureHiddenLoaded(true)
          .catch(() => {});
      });
    },

    accountName: () => {
      const u = get().authUser;
      if (!u) return '';
      return (u.displayName || (u.email ? u.email.split('@')[0] : '') || '').trim();
    },

    submitAuth: async (mode, name, email, password) => {
      const { auth } = getFirebase();
      try {
        if (mode === 'signup') {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          await updateProfile(cred.user, { displayName: name.slice(0, 20) });
          await cred.user.reload().catch(() => {});
          const u = auth.currentUser || cred.user;
          set({ authUser: { uid: u.uid, email: u.email, displayName: u.displayName } });
          get().toast('Account created ✅');
        } else {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          const u = cred.user;
          set({ authUser: { uid: u.uid, email: u.email, displayName: u.displayName } });
          get().toast('Logged in ✅');
        }
        return true;
      } catch (e: any) {
        throw e;
      }
    },

    logout: async () => {
      const { auth } = getFirebase();
      try {
        await fbSignOut(auth);
        set({ authUser: null });
        get().toast('Logged out');
      } catch {
        get().toast('Could not log out.');
      }
    },

    resetPassword: async (email) => {
      const { auth } = getFirebase();
      await sendPasswordResetEmail(auth, email);
      get().toast('Password reset email sent');
    },

    // ── hidden movies ──
    ensureHiddenLoaded: async (force = false) => {
      const owner = hiddenOwnerKey(get().authUser);
      if (!force && hiddenLoadedFor === owner) return;
      hiddenLoadedFor = owner;
      const local = await loadHiddenFromLocal(owner);

      const u = get().authUser;
      if (u && u.uid) {
        try {
          const { db } = getFirebase();
          const snap = await dbGet(dbRef(db, `users/${u.uid}/hiddenMovies`));
          const data = snap.val() || {};
          Object.keys(data).forEach((id) => {
            if (data[id]) local.add(String(id));
          });
        } catch {}
      }
      const ids = [...local];
      saveHiddenToLocal(owner, ids);
      set({ hiddenIds: ids });
    },

    saveHiddenMovie: async (movie) => {
      if (!movie || !movie.id) return;
      await get().ensureHiddenLoaded();
      const id = String(movie.id);
      const ids = Array.from(new Set([...get().hiddenIds, id]));
      set({ hiddenIds: ids });
      const owner = hiddenOwnerKey(get().authUser);
      saveHiddenToLocal(owner, ids);
      const u = get().authUser;
      if (u && u.uid) {
        try {
          const { db } = getFirebase();
          await dbSet(dbRef(db, `users/${u.uid}/hiddenMovies/${id}`), true);
        } catch {}
      }
    },

    removeHiddenMovie: async (id) => {
      id = String(id);
      if (!id) return;
      await get().ensureHiddenLoaded();
      const ids = get().hiddenIds.filter((x) => x !== id);
      set({ hiddenIds: ids });
      const owner = hiddenOwnerKey(get().authUser);
      saveHiddenToLocal(owner, ids);
      const u = get().authUser;
      if (u && u.uid) {
        try {
          const { db } = getFirebase();
          await dbRemove(dbRef(db, `users/${u.uid}/hiddenMovies/${id}`));
        } catch {}
      }
      get().toast('Movie will show again ✅');
    },

    clearHiddenMovies: async () => {
      await get().ensureHiddenLoaded();
      if (!get().hiddenIds.length) return;
      set({ hiddenIds: [] });
      const owner = hiddenOwnerKey(get().authUser);
      saveHiddenToLocal(owner, []);
      const u = get().authUser;
      if (u && u.uid) {
        try {
          const { db } = getFirebase();
          await dbRemove(dbRef(db, `users/${u.uid}/hiddenMovies`));
        } catch {}
      }
      get().toast('Already watched list cleared');
    },

    // ── room link / create / join ──
    applyRoomLink: (code) => {
      const c = (code || '').trim().toUpperCase();
      if (c && /^[A-Z0-9]{4,6}$/.test(c)) {
        set({ landingStep: 'join', prefillJoinCode: c, screen: 'landing' });
      }
    },

    createRoom: async (rawName) => {
      const name = (rawName.trim() || get().accountName()).slice(0, 20);
      if (!name) {
        get().toast('Enter your name or log in');
        return;
      }
      const { cfg } = get();
      set({
        myName: name,
        isHost: true,
        online: true,
        playerId: 'host',
        partnerId: '',
        myVotes: {},
        partnerVotes: null,
        allVotes: null,
        matchesShown: false,
        winnerShown: false,
        loadingText: 'Fetching movies...',
      });
      try {
        await get().ensureHiddenLoaded();
        const movies = await fetchMovies({
          genre: cfg.genre,
          count: cfg.count,
          hidden: new Set(get().hiddenIds),
        });
        set({ movies, loadingText: 'Creating room...' });
        const roomData: RoomData = {
          hostName: name,
          created: Date.now(),
          status: 'waiting',
          maxPlayers: cfg.players,
          settings: { genre: cfg.genre, count: cfg.count, players: cfg.players },
          movies,
          players: { host: { name, joined: Date.now(), done: false, host: true } },
        };
        const code = await createUniqueRoom(roomData);
        roomPath = `rooms/${code}`;
        set({ roomCode: code, phase: 'waiting', lastRoomData: roomData, loadingText: null, screen: 'waiting' });
        startRoomListener();
      } catch (e) {
        set({ loadingText: null });
        get().toast('Error creating room. Try again.');
      }
    },

    joinRoom: async (rawName, rawCode) => {
      const name = (rawName.trim() || get().accountName()).slice(0, 20);
      const code = rawCode.trim().toUpperCase();
      if (!name) {
        get().toast('Enter your name or log in');
        return;
      }
      if (code.length < 4) {
        get().toast('Enter the room code');
        return;
      }
      set({
        myName: name,
        isHost: false,
        online: true,
        playerId: '',
        partnerId: '',
        roomCode: code,
        myVotes: {},
        partnerVotes: null,
        allVotes: null,
        matchesShown: false,
        winnerShown: false,
        loadingText: 'Finding room...',
        joinError: null,
      });
      try {
        const { db } = getFirebase();
        const ref = dbRef(db, `rooms/${code}`);
        const snap = await dbGet(ref);
        if (!snap.exists()) {
          set({ loadingText: null, joinError: 'Room not found.' });
          return;
        }
        const initialRoom: RoomData = snap.val();
        if (initialRoom.status !== 'waiting') {
          set({ loadingText: null, joinError: 'Room already started.' });
          return;
        }
        if (!initialRoom.movies || !initialRoom.movies.length) {
          set({ loadingText: null, joinError: 'Room data is missing.' });
          return;
        }

        const max = Math.max(2, Math.min(8, initialRoom.maxPlayers || initialRoom.settings?.players || 2));
        const joinedAt = Date.now();
        const playerData: PlayerData = { name, joined: joinedAt, done: false };
        let joinedId = '';

        for (let i = 2; i <= max; i++) {
          const id = `p${i}`;
          const slotRef = dbRef(db, `rooms/${code}/players/${id}`);
          const slotTx = await runTransaction(slotRef, (current) => (current === null ? playerData : undefined));
          const val = slotTx.snapshot && slotTx.snapshot.val();
          if (slotTx.committed && val && val.joined === joinedAt && val.name === name) {
            joinedId = id;
            break;
          }
        }

        if (!joinedId) {
          set({ loadingText: null, joinError: 'Room is full.' });
          return;
        }

        const latestSnap = await dbGet(ref);
        const latestRoom: RoomData = latestSnap.val() || initialRoom;
        roomPath = `rooms/${code}`;
        set({
          playerId: joinedId,
          movies: latestRoom.movies || initialRoom.movies,
          phase: 'waiting',
          lastRoomData: latestRoom,
          loadingText: null,
          screen: 'waiting',
        });
        startRoomListener();
      } catch (e) {
        set({ loadingText: null });
        get().toast('Error joining room.');
      }
    },

    startOnlineGame: async () => {
      if (!get().isHost) return;
      const r = roomRef();
      if (!r) return;
      try {
        const snap = await dbGet(r);
        const room: RoomData = snap.val();
        const ids = getActivePlayerIds(room);
        if (ids.length < 2) {
          get().toast('Need at least 2 players');
          return;
        }
        await dbUpdate(r, { status: 'playing', started: Date.now() });
      } catch {
        get().toast('Could not start game.');
      }
    },

    // ── swipe ──
    setupSwipe: () => {
      set({ phase: 'swiping', idx: 0, screen: 'swipe' });
    },

    recordVote: (id, vote) => {
      const { myVotes, idx, movies } = get();
      const nextIdx = idx + 1;
      set({ myVotes: { ...myVotes, [id]: vote }, idx: nextIdx });
      if (nextIdx >= movies.length) get().finishSwiping();
    },

    finishSwiping: () => {
      const st = get();
      if (st.phase !== 'swiping') return;
      audio.stopPreview();
      set({ musicBar: false });

      // local pass-and-play
      if (st.localGame.active) {
        const votes = [...st.localGame.votes];
        votes[st.localGame.currentTurn] = { ...st.myVotes };
        const currentTurn = st.localGame.currentTurn + 1;
        set({ localGame: { ...st.localGame, votes, currentTurn }, phase: 'done' });
        if (currentTurn < st.localGame.players.length) {
          showLocalHandoff(currentTurn);
        } else {
          showLocalMatches();
        }
        return;
      }

      set({ phase: 'done' });

      if (st.online && roomRef() && st.playerId) {
        const r = roomRef()!;
        set({ screen: 'doneWait' });
        startDoneWaitFallback();
        dbUpdate(r, {
          [`votes/${st.playerId}`]: st.myVotes,
          [`players/${st.playerId}/done`]: true,
          [`players/${st.playerId}/finished`]: Date.now(),
        })
          .then(() => {
            checkCompletedRoomNow();
            setTimeout(() => checkCompletedRoomNow(), 800);
            setTimeout(() => checkCompletedRoomNow(), 2500);
          })
          .catch(() => get().toast('Could not save votes. Check Firebase rules.'));
        return;
      }

      if (st.partnerVotes) {
        get().showMatches();
        return;
      }
      set({ screen: 'doneWait' });
    },

    showMatches: () => doShowMatches(),

    chooseMode: (mode) => {
      if (get().myModeChoice) return;
      set({ myModeChoice: mode, modeWaiting: true });
      if (get().online) {
        const cr = childRef(`modeChoices/${get().playerId}`);
        if (cr) dbSet(cr, mode).catch(() => get().toast('Could not save choice.'));
        return;
      }
      launchMode(mode);
    },

    startRanking: (playerName) => {
      const name = playerName || get().myName;
      set({
        phase: 'ranking',
        myRanking: [...get().matchedMovies],
        rankTitle: name.toUpperCase(),
        rankSub: `${name}, move your favourites to the top`,
        screen: 'rank',
      });
    },

    moveRank: (idx, dir) => {
      const list = [...get().myRanking];
      const ni = idx + dir;
      if (ni < 0 || ni >= list.length) return;
      [list[idx], list[ni]] = [list[ni], list[idx]];
      set({ myRanking: list });
    },

    submitRanking: () => {
      const ranks = rankMapFromList(get().myRanking);
      const st = get();

      if (!st.online) {
        if (!st.partnerRanking) {
          // first local player done -> hand to player 2
          const p1 = st.localGame.players[0] || st.myName;
          const p2 = st.localGame.players[1] || 'Player 2';
          set({
            partnerRanking: ranks,
            myRanking: [...st.matchedMovies],
            handoffTitle: `Nice ${p1}!`,
            handoffSub: `Now pass to ${p2}, it's their turn to rank!`,
            handoffBtn: `I'm ${p2} 🎬`,
            handoffAction: 'rankP2',
            handoffRankName: p2,
            screen: 'handoff',
          });
        } else {
          const player2Ranks = ranks;
          const player1Ranks = st.partnerRanking;
          const sorted = st.matchedMovies
            .map((m, i) => ({ ...m, _pos: player1Ranks[m.id] ?? i }))
            .sort((a: any, b: any) => a._pos - b._pos);
          set({ partnerRanking: player2Ranks, myRanking: sorted });
          computeWinner();
        }
        return;
      }

      const cr = childRef(`rankings/${st.playerId}`);
      if (cr) dbSet(cr, ranks).catch(() => get().toast('Could not save ranking.'));
      set({ screen: 'rankWait' });
    },

    // ── local game ──
    selectPlayerCount: (_count) => {
      set({ landingStep: 'localNames' });
    },

    startLocalGame: async (names) => {
      if (names.length < 2) {
        get().toast('Add at least 2 players');
        return;
      }
      const { localCfg } = get();
      set({
        localGame: { active: true, players: names, votes: names.map(() => ({})), currentTurn: 0 },
        online: false,
        loadingText: 'Fetching movies...',
      });
      try {
        await get().ensureHiddenLoaded();
        const movies = await fetchMovies({
          genre: localCfg.genre,
          count: localCfg.count,
          hidden: new Set(get().hiddenIds),
        });
        set({ movies, loadingText: null });
        showLocalHandoff(0);
      } catch {
        set({ loadingText: null });
        get().toast('Error loading movies. Try again.');
      }
    },

    continueLocalGame: () => {
      const st = get();
      if (st.handoffAction === 'rankP2') {
        get().startRanking(st.handoffRankName);
        return;
      }
      const name = st.localGame.players[st.localGame.currentTurn];
      set({
        myName: name,
        myVotes: {},
        partnerVotes: null,
        isHost: true,
        online: false,
        phase: 'swiping',
        idx: 0,
        screen: 'swipe',
      });
    },

    playAgain: () => {
      const wasOnlineHost = get().online;
      const r = roomRef();
      stopRoomListener();
      if (wasOnlineHost && r) {
        try {
          dbRemove(r).catch(() => {});
        } catch {}
      }
      roomPath = '';
      audio.stopPreview();
      set({
        localGame: { active: false, players: [], votes: [], currentTurn: 0 },
        matchedMovies: [],
        myRanking: [],
        partnerRanking: null,
        modeStarted: false,
        myModeChoice: null,
        _localGroupScores: {},
        _localGroupTotal: 0,
        movies: [],
        idx: 0,
        myVotes: {},
        partnerVotes: null,
        allVotes: null,
        lastRoomData: null,
        online: false,
        playerId: '',
        partnerId: '',
        matchesShown: false,
        winnerShown: false,
        winnerMovie: null,
        phase: 'idle',
        musicBar: false,
        prefillJoinCode: '',
        landingStep: 'home',
        screen: 'landing',
      });
    },
  };

  // local helpers that need set/get but are declared after return via hoisting
  function showLocalHandoff(turnIndex: number) {
    const players = get().localGame.players;
    const name = players[turnIndex];
    const isFirst = turnIndex === 0;
    const prevName = !isFirst ? players[turnIndex - 1] : null;
    set({
      handoffTitle: isFirst ? `Hey ${name}!` : `Nice ${prevName}!`,
      handoffSub: isFirst
        ? `You're up first. Swipe the movies then pass the phone.`
        : `Pass the phone to ${name} — don't show your choices!`,
      handoffBtn: `I'm ${name} 🎬`,
      handoffAction: 'continue',
      screen: 'handoff',
    });
  }

  function showLocalMatches() {
    const st = get();
    const total = st.localGame.players.length;
    const movies = st.movies;
    const scores: Record<string, number> = {};
    movies.forEach((m) => {
      scores[m.id] = st.localGame.votes.filter((v) => v[m.id] === true).length;
    });
    const ranked = movies.filter((m) => scores[m.id] > 0).sort((a, b) => scores[b.id] - scores[a.id]);

    set({ localGame: { ...st.localGame, active: false } });

    if (total === 2) {
      set({ myVotes: st.localGame.votes[0], partnerVotes: st.localGame.votes[1] });
      doShowMatches();
      return;
    }

    // group result (>2 local players): ranked picks with vote counts
    let banner: string;
    let sub: string;
    if (!ranked.length) {
      banner = 'NO\nMATCH 😕';
      sub = 'Nobody agreed on anything!';
    } else {
      banner = 'GROUP\nPICKS!';
      sub = `${ranked.length} movie${ranked.length > 1 ? 's' : ''} got votes`;
    }
    set({
      phase: 'matching',
      matchesShown: true,
      matchedMovies: ranked.map((m) => ({ ...m, matchKind: 'perfect' as const })),
      matchBanner: banner,
      matchSub: sub,
      showModeButtons: false,
      _localGroupScores: scores,
      _localGroupTotal: total,
      screen: 'match',
    });
  }
});
