import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ScreenScroll } from '../components/ScreenScroll';
import { GradientText, SecondaryButton, PulseDot } from '../ui';
import { colors, fonts } from '../theme';
import { useStore } from '../store';
import type { Movie } from '../types';

function bannerGradient(banner: string): [string, string] {
  return banner.includes('NO') ? [colors.accent, '#ff6b35'] : [colors.match, '#00b8ff'];
}

function MatchItem({
  movie,
  groupScore,
  groupTotal,
  delay,
}: {
  movie: Movie;
  groupScore?: number;
  groupTotal?: number;
  delay: number;
}) {
  const isMaybe = movie.matchKind === 'maybe';
  return (
    <View style={styles.item}>
      {movie.poster ? (
        <Image source={{ uri: movie.poster }} style={styles.poster} contentFit="cover" />
      ) : (
        <View style={[styles.poster, styles.posterFallback]}>
          <Text style={{ fontSize: 28 }}>{movie.emoji}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{movie.title}</Text>
        <Text style={styles.meta}>
          ⭐ {movie.rating} · {movie.year}
        </Text>
        <Text style={styles.desc} numberOfLines={2}>
          {movie.desc}
        </Text>
        {groupTotal ? (
          <Text style={styles.groupScore}>
            👍 {groupScore}/{groupTotal} players
          </Text>
        ) : (
          <View style={[styles.kind, isMaybe ? styles.kindMaybe : styles.kindPerfect]}>
            <Text style={[styles.kindText, { color: isMaybe ? colors.accent2 : colors.match }]}>
              {isMaybe ? 'Maybe match' : 'Perfect match'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function MatchScreen() {
  const matches = useStore((s) => s.matchedMovies);
  const banner = useStore((s) => s.matchBanner);
  const sub = useStore((s) => s.matchSub);
  const showModeButtons = useStore((s) => s.showModeButtons);
  const modeWaiting = useStore((s) => s.modeWaiting);
  const myModeChoice = useStore((s) => s.myModeChoice);
  const chooseMode = useStore((s) => s.chooseMode);
  const playAgain = useStore((s) => s.playAgain);
  const groupScores = useStore((s) => s._localGroupScores);
  const groupTotal = useStore((s) => s._localGroupTotal);

  const isGroup = groupTotal > 2;

  return (
    <ScreenScroll center={false}>
      <View style={{ alignItems: 'center', width: '100%' }}>
        <GradientText style={styles.banner} gradient={bannerGradient(banner)}>
          {banner}
        </GradientText>
        <Text style={styles.sub}>{sub.toUpperCase()}</Text>

        {matches.length === 0 ? (
          <Text style={styles.noMatch}>Try another round!</Text>
        ) : (
          <View style={{ width: '100%', gap: 10, marginBottom: 24 }}>
            {matches.map((m, i) => (
              <MatchItem
                key={m.id}
                movie={m}
                delay={i}
                groupScore={isGroup ? groupScores[m.id] : undefined}
                groupTotal={isGroup ? groupTotal : undefined}
              />
            ))}
          </View>
        )}

        {showModeButtons && (
          <View style={{ width: '100%', marginBottom: 10 }}>
            <Text style={styles.whatsNext}>WHAT'S NEXT?</Text>
            {modeWaiting && (
              <View style={styles.modeWaitRow}>
                <PulseDot />
                <Text style={styles.modeWaitText}>Waiting for everyone’s choice...</Text>
              </View>
            )}
            <View style={styles.modeRow}>
              <Pressable
                style={{ flex: 1, opacity: modeWaiting && myModeChoice !== 'rank' ? 0.35 : 1 }}
                disabled={modeWaiting}
                onPress={() => chooseMode('rank')}
              >
                <LinearGradient colors={['#7c3aed', '#4f46e5']} style={styles.modeBtn}>
                  <Text style={styles.modeBtnTitle}>🏆 Rank</Text>
                  <Text style={styles.modeBtnSub}>Pick together</Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                style={{ flex: 1, opacity: modeWaiting && myModeChoice !== 'random' ? 0.35 : 1 }}
                disabled={modeWaiting}
                onPress={() => chooseMode('random')}
              >
                <LinearGradient colors={[colors.accent2, '#ff6b35']} style={styles.modeBtn}>
                  <Text style={styles.modeBtnTitle}>🎲 Random</Text>
                  <Text style={styles.modeBtnSub}>Surprise us</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        )}

        <SecondaryButton title="Play Again" onPress={playAgain} style={{ marginTop: 10 }} />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  banner: { fontFamily: fonts.display, fontSize: 64, letterSpacing: 4, textAlign: 'center', lineHeight: 64 },
  sub: { textAlign: 'center', color: colors.muted, fontSize: 11, letterSpacing: 2, marginBottom: 24, marginTop: 6 },
  noMatch: { textAlign: 'center', color: colors.muted, padding: 32, fontSize: 15, fontStyle: 'italic', fontFamily: fonts.body },
  item: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(0,212,160,0.15)',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  poster: { width: 52, height: 74, borderRadius: 8, backgroundColor: colors.surface },
  posterFallback: { alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 0.5, color: colors.match },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2, fontFamily: fonts.body },
  desc: { fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 5, lineHeight: 17, fontFamily: fonts.body },
  groupScore: { fontSize: 12, color: colors.match, marginTop: 4, fontFamily: fonts.body },
  kind: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, borderWidth: 1 },
  kindPerfect: { backgroundColor: 'rgba(0,212,160,0.12)', borderColor: 'rgba(0,212,160,0.25)' },
  kindMaybe: { backgroundColor: 'rgba(245,166,35,0.12)', borderColor: 'rgba(245,166,35,0.25)' },
  kindText: { fontSize: 10, letterSpacing: 0.7, textTransform: 'uppercase', fontFamily: fonts.body },
  whatsNext: { fontSize: 11, color: colors.muted, letterSpacing: 2, textAlign: 'center', marginBottom: 10 },
  modeWaitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  modeWaitText: { fontSize: 12, color: colors.muted, fontFamily: fonts.body },
  modeRow: { flexDirection: 'row', gap: 10 },
  modeBtn: { borderRadius: 13, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  modeBtnTitle: { color: '#fff', fontFamily: fonts.bodyMedium, fontSize: 14 },
  modeBtnSub: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2, fontFamily: fonts.body },
});
