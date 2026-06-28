import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { ScreenScroll } from '../components/ScreenScroll';
import {
  Logo,
  StepTitle,
  PrimaryButton,
  SecondaryButton,
  BigButton,
  BackButton,
  Pill,
  Field,
} from '../ui';
import { colors, fonts } from '../theme';
import {
  GENRE_OPTIONS,
  PLAYER_OPTIONS,
  COUNT_OPTIONS,
  LOCAL_COUNT_OPTIONS,
} from '../constants';
import { useStore } from '../store';
import { fetchMovieInfo } from '../api/tmdb';
import type { Movie } from '../types';

function PillRow({
  options,
  value,
  onSelect,
}: {
  options: { id: number; label: string }[];
  value: number;
  onSelect: (id: number) => void;
}) {
  return (
    <View style={styles.pillRow}>
      {options.map((o) => (
        <Pill key={o.id} label={o.label} selected={value === o.id} onPress={() => onSelect(o.id)} />
      ))}
    </View>
  );
}

// ── HOME ─────────────────────────────────────────────────────
function HomeStep() {
  const setStep = useStore((s) => s.setStep);
  const authUser = useStore((s) => s.authUser);
  const authReady = useStore((s) => s.authReady);
  const accountName = useStore((s) => s.accountName);
  const logout = useStore((s) => s.logout);

  return (
    <View style={{ alignItems: 'center', width: '100%', gap: 0 }}>
      <Logo size={80} />
      <Text style={styles.tagline}>SWIPE TOGETHER · WATCH TOGETHER</Text>

      <View style={styles.authBox}>
        {authUser ? (
          <>
            <Text style={styles.authStatus}>
              Signed in as <Text style={styles.authName}>{accountName() || 'your account'}</Text>
              {authUser.email ? `\n${authUser.email}` : ''}
            </Text>
            <SecondaryButton title="Log Out" onPress={logout} />
          </>
        ) : (
          <>
            <Text style={styles.authStatus}>
              {authReady ? 'Continue as guest, or sign in to save your name.' : 'Checking account...'}
            </Text>
            <View style={styles.authActions}>
              <SecondaryButton title="Log In" onPress={() => setStep('auth')} style={{ flex: 1 }} />
              <PrimaryButton title="Create Account" onPress={() => setStep('auth')} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </View>

      <View style={{ width: '100%', gap: 12, marginTop: 8 }}>
        <BigButton title="🎬 Start a Room" variant="start" onPress={() => setStep('create')} />
        <BigButton title="🔗 Join a Room" variant="join" onPress={() => setStep('join')} />
        <BigButton title="📱 Local Game" variant="local" onPress={() => setStep('local')} />
        <SecondaryButton title="👁  Manage Already Watched" onPress={() => setStep('watched')} />
      </View>
    </View>
  );
}

// ── AUTH (login / signup) ────────────────────────────────────
function authErrorMessage(error: any): string {
  const code = error?.code || '';
  if (code.includes('email-already-in-use')) return 'This email already has an account.';
  if (code.includes('invalid-email')) return 'Enter a valid email.';
  if (code.includes('weak-password')) return 'Password must be at least 6 characters.';
  if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('user-not-found'))
    return 'Email or password is incorrect.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again later.';
  if (code.includes('operation-not-allowed')) return 'Email/password login is not enabled in Firebase yet.';
  return error?.message || 'Account error. Try again.';
}

function AuthStep() {
  const setStep = useStore((s) => s.setStep);
  const submitAuth = useStore((s) => s.submitAuth);
  const resetPassword = useStore((s) => s.resetPassword);
  const toast = useStore((s) => s.toast);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr('');
    if (!email.trim()) return setErr('Enter your email.');
    if (!password || password.length < 6) return setErr('Password must be at least 6 characters.');
    if (mode === 'signup' && !name.trim()) return setErr('Enter your name.');
    setBusy(true);
    try {
      await submitAuth(mode, name.trim(), email.trim(), password);
      setStep('home');
    } catch (e) {
      setErr(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ width: '100%', gap: 14 }}>
      <BackButton onPress={() => setStep('home')} />
      <Logo size={50} />
      <StepTitle>{mode === 'signup' ? 'Create Account' : 'Log In'}</StepTitle>
      {mode === 'signup' && (
        <Field placeholder="Your name" maxLength={20} value={name} onChangeText={setName} />
      )}
      <Field
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
      {!!err && <Text style={styles.err}>{err}</Text>}
      <PrimaryButton
        title={busy ? (mode === 'signup' ? 'Creating...' : 'Logging in...') : mode === 'signup' ? 'Create Account' : 'Log In'}
        onPress={submit}
        disabled={busy}
      />
      <SecondaryButton
        title={mode === 'signup' ? 'Log in instead' : 'Create an account instead'}
        onPress={() => setMode(mode === 'signup' ? 'login' : 'signup')}
      />
      <Pressable
        onPress={() => {
          if (!email.trim()) return setErr('Enter your email first.');
          resetPassword(email.trim()).catch((e) => setErr(authErrorMessage(e)));
        }}
      >
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>
      <Text style={styles.authMini}>
        You can still play as guest. Login saves your name and hidden movies.
      </Text>
    </View>
  );
}

// ── WATCHED DASHBOARD ────────────────────────────────────────
function WatchedStep() {
  const setStep = useStore((s) => s.setStep);
  const authUser = useStore((s) => s.authUser);
  const hiddenIds = useStore((s) => s.hiddenIds);
  const ensureHiddenLoaded = useStore((s) => s.ensureHiddenLoaded);
  const removeHiddenMovie = useStore((s) => s.removeHiddenMovie);
  const clearHiddenMovies = useStore((s) => s.clearHiddenMovies);
  const [items, setItems] = useState<Movie[] | null>(null);

  useEffect(() => {
    ensureHiddenLoaded(true).catch(() => {});
  }, [ensureHiddenLoaded]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await Promise.all(hiddenIds.filter(Boolean).map((id) => fetchMovieInfo(id)));
      if (alive) setItems(list);
    })();
    return () => {
      alive = false;
    };
  }, [hiddenIds]);

  return (
    <View style={{ width: '100%', gap: 12 }}>
      <BackButton onPress={() => setStep('home')} />
      <Logo size={46} />
      <StepTitle>Already Watched</StepTitle>
      <Text style={styles.watchNote}>
        {authUser
          ? 'Synced to your account. Remove a movie here if you want it to appear again.'
          : 'Saved on this phone. Log in to sync this list across devices.'}
      </Text>
      <Text style={styles.watchCount}>
        {hiddenIds.length} MOVIE{hiddenIds.length === 1 ? '' : 'S'} HIDDEN
      </Text>

      {items === null ? (
        <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} />
      ) : items.length === 0 ? (
        <View style={styles.watchEmpty}>
          <Text style={styles.watchEmptyText}>
            No already-watched movies yet.{'\n'}Tap 👁 Already watched while swiping to add one.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 9 }}>
          {items.map((m) => (
            <View key={m.id} style={styles.watchRow}>
              {m.poster ? (
                <Image source={{ uri: m.poster }} style={styles.watchPoster} contentFit="cover" />
              ) : (
                <View style={[styles.watchPoster, styles.watchPosterFallback]}>
                  <Text style={{ fontSize: 22 }}>🎬</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.watchTitle} numberOfLines={1}>
                  {m.title}
                </Text>
                <Text style={styles.watchMeta}>
                  ⭐ {m.rating} · {m.year}
                </Text>
              </View>
              <Pressable style={styles.watchRemove} onPress={() => removeHiddenMovie(String(m.id))}>
                <Text style={styles.watchRemoveText}>Show again</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {hiddenIds.length > 0 && <SecondaryButton title="Clear All" onPress={clearHiddenMovies} />}
    </View>
  );
}

// ── CREATE ROOM ──────────────────────────────────────────────
function CreateStep() {
  const setStep = useStore((s) => s.setStep);
  const cfg = useStore((s) => s.cfg);
  const setCfg = useStore((s) => s.setCfg);
  const createRoom = useStore((s) => s.createRoom);
  const accountName = useStore((s) => s.accountName);
  const [name, setName] = useState(accountName());

  return (
    <View style={{ width: '100%', gap: 14 }}>
      <BackButton onPress={() => setStep('home')} />
      <Logo size={46} />
      <StepTitle>Your Name</StepTitle>
      <Field placeholder="Enter your name" maxLength={20} value={name} onChangeText={setName} />

      <StepTitle>Online Players</StepTitle>
      <View style={styles.pillRow}>
        {PLAYER_OPTIONS.map((n) => (
          <Pill key={n} label={String(n)} selected={cfg.players === n} onPress={() => setCfg({ players: n })} />
        ))}
      </View>

      <StepTitle>Category</StepTitle>
      <PillRow options={GENRE_OPTIONS} value={cfg.genre} onSelect={(id) => setCfg({ genre: id })} />

      <StepTitle>How Many Movies?</StepTitle>
      <View style={styles.pillRow}>
        {COUNT_OPTIONS.map((n) => (
          <Pill key={n} label={String(n)} selected={cfg.count === n} onPress={() => setCfg({ count: n })} />
        ))}
      </View>

      <PrimaryButton title="Create Room →" onPress={() => createRoom(name)} style={{ marginTop: 4 }} />
    </View>
  );
}

// ── JOIN ROOM ────────────────────────────────────────────────
function JoinStep() {
  const setStep = useStore((s) => s.setStep);
  const joinRoom = useStore((s) => s.joinRoom);
  const joinError = useStore((s) => s.joinError);
  const prefill = useStore((s) => s.prefillJoinCode);
  const accountName = useStore((s) => s.accountName);
  const [name, setName] = useState(accountName());
  const [code, setCode] = useState(prefill);

  return (
    <View style={{ width: '100%', gap: 14 }}>
      <BackButton onPress={() => setStep('home')} />
      <Logo size={46} />
      <StepTitle>Your Name</StepTitle>
      <Field placeholder="Enter your name" maxLength={20} value={name} onChangeText={setName} />
      <StepTitle>Room Code</StepTitle>
      <Field
        placeholder="e.g. MOVIE"
        maxLength={6}
        autoCapitalize="characters"
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        style={styles.codeInput}
      />
      {!!joinError && <Text style={styles.err}>{joinError}</Text>}
      <SecondaryButton title="Join Room →" onPress={() => joinRoom(name, code)} style={{ marginTop: 4 }} />
    </View>
  );
}

// ── LOCAL: player count ──────────────────────────────────────
function LocalStep() {
  const setStep = useStore((s) => s.setStep);
  const selectPlayerCount = useStore((s) => s.selectPlayerCount);
  return (
    <View style={{ width: '100%', gap: 14 }}>
      <BackButton onPress={() => setStep('home')} />
      <Logo size={46} />
      <StepTitle>How many players?</StepTitle>
      <View style={styles.countGrid}>
        {PLAYER_OPTIONS.map((n) => (
          <Pressable
            key={n}
            style={styles.countBtn}
            onPress={() => {
              setLocalCount(n);
              selectPlayerCount(n);
            }}
          >
            <Text style={styles.countBtnText}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// store helper to remember chosen count for the names step
let chosenLocalCount = 2;
function setLocalCount(n: number) {
  chosenLocalCount = n;
}

// ── LOCAL: names ─────────────────────────────────────────────
function LocalNamesStep() {
  const setStep = useStore((s) => s.setStep);
  const [names, setNames] = useState<string[]>(Array.from({ length: chosenLocalCount }, () => ''));

  return (
    <View style={{ width: '100%', gap: 10 }}>
      <BackButton onPress={() => setStep('local')} />
      <Logo size={46} />
      <StepTitle>Enter Names</StepTitle>
      <View style={{ gap: 8 }}>
        {names.map((v, i) => (
          <Field
            key={i}
            placeholder={`Player ${i + 1} name`}
            maxLength={20}
            value={v}
            onChangeText={(t) => setNames((arr) => arr.map((x, j) => (j === i ? t : x)))}
          />
        ))}
      </View>
      <PrimaryButton
        title="Next →"
        onPress={() => {
          pendingNames = names.map((n) => n.trim()).filter(Boolean);
          setStep('localSettings');
        }}
        style={{ marginTop: 4 }}
      />
    </View>
  );
}

let pendingNames: string[] = [];

// ── LOCAL: settings ──────────────────────────────────────────
function LocalSettingsStep() {
  const setStep = useStore((s) => s.setStep);
  const localCfg = useStore((s) => s.localCfg);
  const setLocalCfg = useStore((s) => s.setLocalCfg);
  const startLocalGame = useStore((s) => s.startLocalGame);

  return (
    <View style={{ width: '100%', gap: 14 }}>
      <BackButton onPress={() => setStep('localNames')} />
      <Logo size={46} />
      <StepTitle>Category</StepTitle>
      <PillRow options={GENRE_OPTIONS} value={localCfg.genre} onSelect={(id) => setLocalCfg({ genre: id })} />
      <StepTitle>How Many Movies?</StepTitle>
      <View style={styles.pillRow}>
        {LOCAL_COUNT_OPTIONS.map((n) => (
          <Pill
            key={n}
            label={String(n)}
            selected={localCfg.count === n}
            onPress={() => setLocalCfg({ count: n })}
          />
        ))}
      </View>
      <PrimaryButton title="Let's Go 🎬" onPress={() => startLocalGame(pendingNames)} style={{ marginTop: 4 }} />
    </View>
  );
}

// ── Landing router ───────────────────────────────────────────
export function LandingScreen() {
  const step = useStore((s) => s.landingStep);
  let body: React.ReactNode;
  switch (step) {
    case 'auth':
      body = <AuthStep />;
      break;
    case 'watched':
      body = <WatchedStep />;
      break;
    case 'create':
      body = <CreateStep />;
      break;
    case 'join':
      body = <JoinStep />;
      break;
    case 'local':
      body = <LocalStep />;
      break;
    case 'localNames':
      body = <LocalNamesStep />;
      break;
    case 'localSettings':
      body = <LocalSettingsStep />;
      break;
    default:
      body = <HomeStep />;
  }
  return <ScreenScroll center={step === 'home'}>{body}</ScreenScroll>;
}

const styles = StyleSheet.create({
  tagline: { color: colors.muted, fontSize: 11, letterSpacing: 3, marginTop: 4, marginBottom: 24 },
  authBox: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  authStatus: { fontSize: 12, color: colors.muted, lineHeight: 18, textAlign: 'center', fontFamily: fonts.body },
  authName: { color: colors.text, fontFamily: fonts.bodyMedium },
  authActions: { flexDirection: 'row', gap: 8 },
  authMini: { fontSize: 11, color: colors.muted, textAlign: 'center', lineHeight: 16, fontFamily: fonts.body },
  link: { color: colors.accent2, fontFamily: fonts.body, fontSize: 12, textDecorationLine: 'underline', alignSelf: 'flex-start' },
  err: { color: colors.accent, fontSize: 12, fontFamily: fonts.body },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  codeInput: { fontSize: 24, letterSpacing: 6, textAlign: 'center', textTransform: 'uppercase' },
  countGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  countBtn: {
    width: '22%',
    aspectRatio: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBtnText: { fontFamily: fonts.display, fontSize: 28, color: colors.text, letterSpacing: 2 },
  watchNote: { fontSize: 12, color: colors.muted, lineHeight: 18, textAlign: 'center', fontFamily: fonts.body },
  watchCount: { fontSize: 11, color: colors.accent2, letterSpacing: 2, textAlign: 'center' },
  watchEmpty: {
    width: '100%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 24,
  },
  watchEmptyText: { color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', fontFamily: fonts.body },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 9,
  },
  watchPoster: { width: 42, height: 60, borderRadius: 7, backgroundColor: colors.surface },
  watchPosterFallback: { alignItems: 'center', justifyContent: 'center' },
  watchTitle: { fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.5, color: colors.text },
  watchMeta: { fontSize: 11, color: colors.muted, marginTop: 2, fontFamily: fonts.body },
  watchRemove: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(0,212,160,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0,212,160,0.22)',
  },
  watchRemoveText: { color: colors.match, fontFamily: fonts.body, fontSize: 12 },
});
